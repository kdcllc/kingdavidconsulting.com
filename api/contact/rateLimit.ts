/**
 * Rate limiting for the anonymous contact endpoint.
 *
 * Two layers:
 * 1. An in-memory counter - free, but only covers a single warm instance and
 *    resets on cold start. On a Y1 consumption plan that is not a real limit.
 * 2. A Table Storage counter shared by every instance, which is the actual
 *    enforcement point. It fails open: a storage outage must not block a
 *    legitimate inquiry.
 */

import { TableClient, odata } from '@azure/data-tables';
import { getStorageConnectionString, tableClientOptions } from './storage';

interface RateLimitEntry {
  count: number;
  firstRequestAt: number;
  lastRequestAt: number;
}

// Per-instance fast path.
const inMemoryStore = new Map<string, RateLimitEntry>();

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_LIMIT_MAX_REQUESTS = 5; // 5 requests per hour per IP

export type RateLimitDecision = { allowed: true } | { allowed: false; retryAfterSeconds: number };

/**
 * Clean up old entries periodically to prevent unbounded memory growth
 */
const cleanupOldEntries = () => {
  const now = Date.now();
  for (const [key, entry] of inMemoryStore.entries()) {
    if (now - entry.lastRequestAt > RATE_LIMIT_WINDOW_MS * 2) {
      inMemoryStore.delete(key);
    }
  }
};

/**
 * Evaluate a counter against the window and return the decision plus the
 * counter state to persist. Shared by both layers so they cannot drift.
 */
const evaluate = (
  entry: RateLimitEntry | null,
  now: number,
): { decision: RateLimitDecision; next: RateLimitEntry | null } => {
  if (!entry || now - entry.firstRequestAt >= RATE_LIMIT_WINDOW_MS) {
    return {
      decision: { allowed: true },
      next: { count: 1, firstRequestAt: now, lastRequestAt: now },
    };
  }

  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    const nextWindowStart = entry.firstRequestAt + RATE_LIMIT_WINDOW_MS;
    return {
      decision: { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((nextWindowStart - now) / 1000)) },
      next: null,
    };
  }

  return {
    decision: { allowed: true },
    next: { count: entry.count + 1, firstRequestAt: entry.firstRequestAt, lastRequestAt: now },
  };
};

/**
 * Per-instance check. Cheap, but not authoritative - see checkDurableRateLimit.
 */
export const checkRateLimit = (sourceIp: string): RateLimitDecision => {
  cleanupOldEntries();

  const now = Date.now();
  const key = `contact:${sourceIp}`;
  const { decision, next } = evaluate(inMemoryStore.get(key) ?? null, now);

  if (next) {
    inMemoryStore.set(key, next);
  }

  return decision;
};

/**
 * Table Storage RowKeys may not contain / \ # ? or control characters.
 * The caller only ever passes an already-validated IPv4/IPv6 address, so an
 * allowlist of the characters those can contain is both simpler and stricter.
 */
const DISALLOWED_IN_ROW_KEY = /[^0-9a-fA-F.:]/g;

const toRowKey = (sourceIp: string): string => sourceIp.replace(DISALLOWED_IN_ROW_KEY, '_');

export const getRateLimitTableName = (): string => process.env.RATE_LIMIT_TABLE_NAME || 'ContactRateLimit';

const RATE_LIMIT_PARTITION = 'contact';

let rateLimitClient: TableClient | null = null;
let rateLimitTableReady: Promise<void> | null = null;

const getRateLimitClient = (): TableClient => {
  if (!rateLimitClient) {
    const connectionString = getStorageConnectionString();
    rateLimitClient = TableClient.fromConnectionString(
      connectionString,
      getRateLimitTableName(),
      tableClientOptions(connectionString),
    );
  }
  return rateLimitClient;
};

const ensureRateLimitTable = async (client: TableClient): Promise<void> => {
  if (!rateLimitTableReady) {
    rateLimitTableReady = client
      .createTable()
      .then(() => undefined)
      .catch((error: any) => {
        if (error?.statusCode === 409) {
          return;
        }
        rateLimitTableReady = null;
        throw error;
      });
  }
  return rateLimitTableReady;
};

interface RateLimitRow {
  partitionKey: string;
  rowKey: string;
  count: number;
  firstRequestAt: number;
  lastRequestAt: number;
}

/**
 * Cross-instance rate limit backed by Table Storage.
 *
 * Uses an ETag on update so two concurrent invocations cannot both read the
 * same count and write count+1. A lost race (412) is treated as allowed - the
 * window is an hour, so one extra request through the gap is immaterial.
 *
 * Fails open on any storage error.
 */
export const checkDurableRateLimit = async (
  sourceIp: string,
  onError?: (message: string) => void,
): Promise<RateLimitDecision> => {
  if (sourceIp === 'unknown') {
    // No identity to key on; the in-memory layer is all we have.
    return { allowed: true };
  }

  const now = Date.now();
  const rowKey = toRowKey(sourceIp);

  try {
    const client = getRateLimitClient();
    await ensureRateLimitTable(client);

    let existing: (RateLimitRow & { etag?: string }) | null = null;
    try {
      existing = (await client.getEntity<RateLimitRow>(RATE_LIMIT_PARTITION, rowKey)) as unknown as RateLimitRow & {
        etag?: string;
      };
    } catch (error: any) {
      if (error?.statusCode !== 404) {
        throw error;
      }
    }

    const { decision, next } = evaluate(
      existing
        ? {
            count: Number(existing.count) || 0,
            firstRequestAt: Number(existing.firstRequestAt) || now,
            lastRequestAt: Number(existing.lastRequestAt) || now,
          }
        : null,
      now,
    );

    if (!next) {
      return decision;
    }

    const row = { partitionKey: RATE_LIMIT_PARTITION, rowKey, ...next };

    if (existing) {
      await client.updateEntity(row, 'Replace', { etag: existing.etag });
    } else {
      await client.createEntity(row);
    }

    return decision;
  } catch (error: any) {
    // 412 (etag conflict) and 409 (concurrent create) both mean another
    // invocation won the race; anything else means storage is unhappy.
    // Allow the request either way rather than dropping a real inquiry.
    if (error?.statusCode !== 412 && error?.statusCode !== 409) {
      const message = error instanceof Error ? error.message : 'Unknown rate limit storage error';
      onError?.(`[RateLimit] Durable check failed open: ${message}`);
    }
    return { allowed: true };
  }
};

/**
 * Purge rate limit rows older than two windows. Not called on the request path;
 * wire it to a timer trigger if the table grows.
 */
export const purgeExpiredRateLimits = async (): Promise<number> => {
  const client = getRateLimitClient();
  await ensureRateLimitTable(client);

  const cutoff = Date.now() - RATE_LIMIT_WINDOW_MS * 2;
  let removed = 0;

  const entities = client.listEntities<RateLimitRow>({
    queryOptions: { filter: odata`PartitionKey eq ${RATE_LIMIT_PARTITION}` },
  });

  for await (const entity of entities) {
    if (Number(entity.lastRequestAt) < cutoff) {
      await client.deleteEntity(entity.partitionKey as string, entity.rowKey as string);
      removed += 1;
    }
  }

  return removed;
};

/**
 * For testing: clear all in-memory rate limit entries and cached clients.
 */
export const clearRateLimitStore = () => {
  inMemoryStore.clear();
  rateLimitClient = null;
  rateLimitTableReady = null;
};
