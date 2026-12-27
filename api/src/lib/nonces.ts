// Single-use challenge nonce store. Type-only SDK import: `table` is a TableClient subset.

import type { TableClient } from '@azure/data-tables';

export const NONCE_PK = 'n';
export const NONCE_TABLE = 'challengenonces';
export const NONCE_CLEAN_MAX = 25;

const NONCE_RE = /^[A-Za-z0-9_-]{16,64}$/;

type NumLike = number | { value: number } | undefined;

// Parameter types follow TableClient. The listed row is declared here: the SDK's generic entity result does not know `expiresAt`.
type TableKeys = Parameters<TableClient['createEntity']>[0];

export interface NonceTableLike {
  createEntity(entity: TableKeys & Record<string, unknown>): Promise<unknown>;
  deleteEntity(...a: Parameters<TableClient['deleteEntity']>): Promise<unknown>;
  listEntities(
    options: { queryOptions: { filter: string } } & Parameters<TableClient['listEntities']>[0],
  ): AsyncIterable<Partial<TableKeys> & { expiresAt?: NumLike }>;
}

export type ConsumeResult = 'fresh' | 'reused' | 'error';

export interface NonceStore {
  consume(nonce: string, expiresAt: number): Promise<ConsumeResult>;
}

const num = (v: unknown): number => Number(v && typeof v === 'object' && 'value' in v ? v.value : v);
// Epoch milliseconds exceed Int32, which the Tables SDK would pick for a plain integer.
const dbl = (n: number) => ({ value: n, type: 'Double' });

async function cleanup(table: NonceTableLike, cutoff: number, max: number): Promise<number> {
  const filter = `PartitionKey eq '${NONCE_PK}' and expiresAt lt ${cutoff}.0`;
  let n = 0;
  for await (const e of table.listEntities({ queryOptions: { filter } })) {
    if (!(num(e.expiresAt) < cutoff)) continue;
    await table.deleteEntity(e.partitionKey ?? NONCE_PK, e.rowKey ?? '');
    n += 1;
    if (n >= max) break;
  }
  return n;
}

export function createNonceStore(opts: { table: NonceTableLike; now: () => number; log?: (...a: unknown[]) => void }): NonceStore {
  const { table, now, log } = opts;
  return {
    async consume(nonce, expiresAt) {
      try {
        if (typeof nonce !== 'string' || !NONCE_RE.test(nonce)) return 'reused';
        try {
          await table.createEntity({ partitionKey: NONCE_PK, rowKey: nonce, expiresAt: dbl(expiresAt) });
        } catch (err) {
          const e = err as { statusCode?: number; code?: string; name?: string };
          if (e?.statusCode === 409) return 'reused';
          log?.('nonce table error', e?.statusCode ?? e?.code ?? e?.name);
          return 'error';
        }
        try {
          await cleanup(table, Math.floor(Number(now())), NONCE_CLEAN_MAX);
        } catch {
          // best effort
        }
        return 'fresh';
      } catch (err) {
        const e = err as { statusCode?: number; code?: string; name?: string };
        try {
          log?.('nonce table error', e?.statusCode ?? e?.code ?? e?.name);
        } catch {
          // never throw
        }
        return 'error';
      }
    },
  };
}
