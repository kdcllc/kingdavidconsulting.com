// Table Storage for the Claude connector's OAuth state. SDK-free: the table is a TableClient subset.
//
//   mcpauth  PartitionKey <kind>, RowKey scrypt(token) as hex
//
// Only hashes of codes and tokens are stored, so a copy of the table can't be replayed.
// Every row carries expiresAt; an expired row reads as missing and is deleted when found.
import { randomBytes, scrypt, type ScryptOptions } from 'node:crypto';
import type { TableClient } from '@azure/data-tables';
import { safeParse } from 'valibot';
import { storedAuthRecordSchema } from '../../shared/schemas.js';

export const AUTH_TABLE = 'mcpauth';

export const AUTH_KINDS = ['pending', 'code', 'access', 'refresh'] as const;
export type AuthKind = (typeof AUTH_KINDS)[number];

/** What a signed-in admin allowed one client to do. */
export interface Grant {
  /** SWA client principal userId of the admin who approved. */
  userId: string;
  clientId: string;
  redirectUri: string;
  /** The MCP server URL the tokens are for (RFC 8707 resource). */
  resource: string;
  scope: string;
}

export interface AuthRecord extends Grant {
  /** PKCE S256 challenge; pending and code rows only. */
  codeChallenge?: string;
  /** Client state echoed on the redirect; pending rows only. */
  state?: string;
  /** Epoch milliseconds. */
  expiresAt: number;
}

type Entity = Record<string, unknown>;

export interface AuthTableLike {
  getEntity(...a: Parameters<TableClient['getEntity']>): Promise<Entity>;
  upsertEntity(entity: Entity, mode?: Parameters<TableClient['upsertEntity']>[1]): Promise<unknown>;
  deleteEntity(...a: Parameters<TableClient['deleteEntity']>): Promise<unknown>;
}

export interface AuthStore {
  put(kind: AuthKind, token: string, record: AuthRecord): Promise<void>;
  /** The live record, or null when missing or expired. */
  get(kind: AuthKind, token: string, nowMs: number): Promise<AuthRecord | null>;
  /** Reads and deletes (single use). null when missing, expired, or already taken by another request. */
  take(kind: AuthKind, token: string, nowMs: number): Promise<AuthRecord | null>;
}

// scrypt, a deliberately slow key-derivation function, so the stored key can't be turned back into a
// working token cheaply. The salt is fixed because the key is also the row's lookup key: the same token
// must always give the same key. Changing any of these settings invalidates every stored code and token.
const HASH_SALT = 'kdc-mcpauth-v1';
const HASH_BYTES = 32;
const HASH_OPTIONS: ScryptOptions = { N: 16384, r: 8, p: 1 };

/** The row key for a token: scrypt(token) as 64 hex characters. */
export const hashToken = (token: string): Promise<string> =>
  new Promise((resolve, reject) => {
    scrypt(token, HASH_SALT, HASH_BYTES, HASH_OPTIONS, (err, key) => (err ? reject(err) : resolve(key.toString('hex'))));
  });

/** A random URL-safe token (32 bytes → 43 characters). */
export const newToken = (bytes = 32): string => randomBytes(bytes).toString('base64url');

const isNotFound = (err: unknown): boolean => (err as { statusCode?: number } | null)?.statusCode === 404;

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

function parseRecord(e: Entity): AuthRecord | null {
  try {
    const parsed = safeParse(storedAuthRecordSchema, JSON.parse(str(e.data)));
    if (!parsed.success) return null;
    const v = parsed.output;
    const rec: AuthRecord = {
      userId: str(v.userId),
      clientId: str(v.clientId),
      redirectUri: str(v.redirectUri),
      resource: str(v.resource),
      scope: str(v.scope),
      expiresAt: v.expiresAt,
    };
    if (typeof v.codeChallenge === 'string') rec.codeChallenge = v.codeChallenge;
    if (typeof v.state === 'string') rec.state = v.state;
    return rec;
  } catch {
    return null;
  }
}

export function createAuthStore(table: AuthTableLike): AuthStore {
  async function read(kind: AuthKind, key: string): Promise<AuthRecord | null> {
    try {
      return parseRecord(await table.getEntity(kind, key));
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  /** true when this call deleted the row; false when it was already gone. */
  async function remove(kind: AuthKind, key: string): Promise<boolean> {
    try {
      await table.deleteEntity(kind, key);
      return true;
    } catch (err) {
      if (isNotFound(err)) return false;
      throw err;
    }
  }

  return {
    async put(kind, token, record) {
      await table.upsertEntity({ partitionKey: kind, rowKey: await hashToken(token), data: JSON.stringify(record) }, 'Replace');
    },

    async get(kind, token, nowMs) {
      const key = await hashToken(token);
      const rec = await read(kind, key);
      if (!rec) return null;
      if (rec.expiresAt <= nowMs) {
        await remove(kind, key).catch(() => false);
        return null;
      }
      return rec;
    },

    async take(kind, token, nowMs) {
      const key = await hashToken(token);
      const rec = await read(kind, key);
      if (!rec) return null;
      // Whoever deletes the row owns it; a second request racing for the same code gets null.
      if (!(await remove(kind, key))) return null;
      return rec.expiresAt > nowMs ? rec : null;
    },
  };
}
