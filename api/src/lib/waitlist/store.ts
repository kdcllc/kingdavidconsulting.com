// Table Storage persistence for waitlist sign-ups. SDK-free: the table is a TableClient subset.
//
//   waitlist  PartitionKey 'entry', RowKey <hex SHA-256 of the normalized email>
import { createHash } from 'node:crypto';
import type { TableClient } from '@azure/data-tables';
import { normalizeEmail } from '../../shared/contract.js';
import {
  AGENT_STAGES,
  BUDGET_OPTIONS,
  HELP_OPTIONS,
  ORG_TYPES,
  REF_SOURCES,
  START_OPTIONS,
  TOOLS,
  WAITLIST_OUTCOMES,
  WAITLIST_STATUSES,
  WAITLIST_TAGS,
  WAITLIST_TIERS,
  type WaitlistEntry,
  type WaitlistInput,
  type WaitlistTag,
  type WaitlistTier,
} from '../../shared/waitlist.js';

export const WAITLIST_TABLE = 'waitlist';
export const WAITLIST_PK = 'entry';

export type Entity = Record<string, unknown>;

export interface WaitlistTableLike {
  getEntity(...a: Parameters<TableClient['getEntity']>): Promise<Entity>;
  upsertEntity(entity: Entity, mode?: Parameters<TableClient['upsertEntity']>[1]): Promise<unknown>;
  createEntity(entity: Entity): Promise<unknown>;
  deleteEntity(...a: Parameters<TableClient['deleteEntity']>): Promise<unknown>;
  listEntities(options: { queryOptions: { filter: string } } & Parameters<TableClient['listEntities']>[0]): AsyncIterable<Entity>;
}

export interface Scored {
  score: number;
  tier: WaitlistTier;
  tags: WaitlistTag[];
}

export interface WaitlistStore {
  /**
   * Inserts, or updates the row for the same email (admin fields are kept).
   * existed is false for only one caller per email: the one whose create-only insert succeeded.
   */
  upsertSignup(input: WaitlistInput, scored: Scored, nowIso: string): Promise<{ entry: WaitlistEntry; existed: boolean }>;
  list(): Promise<WaitlistEntry[]>;
  /** null when the entry does not exist (404); any other table error is thrown. */
  get(id: string): Promise<WaitlistEntry | null>;
  save(entry: WaitlistEntry): Promise<void>;
  /** false when the entry does not exist (404); any other table error is thrown. */
  deleteEntry(id: string): Promise<boolean>;
}

const s = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number => (Number.isFinite(Number(v)) ? Number(v) : 0);

const oneOf = <T extends string, F>(list: readonly T[], v: unknown, fallback: F): T | F => list.find((x) => x === v) ?? fallback;
const ids = <T extends string>(list: readonly { id: T }[]): T[] => list.map((o) => o.id);

/** The known values in a stored JSON array string; corrupt values read as []. */
function readList<T extends string>(allowed: readonly T[], v: unknown): T[] {
  try {
    const parsed: unknown = JSON.parse(s(v));
    return Array.isArray(parsed) ? allowed.filter((x) => parsed.includes(x)) : [];
  } catch {
    return [];
  }
}

export const waitlistId = (email: string): string => createHash('sha256').update(normalizeEmail(email)).digest('hex');

function toEntity(entry: WaitlistEntry): Entity {
  const { id, tools, tags, source, ...rest } = entry;
  return {
    ...rest,
    ...source,
    partitionKey: WAITLIST_PK,
    rowKey: id,
    tools: JSON.stringify(tools),
    tags: JSON.stringify(tags),
  };
}

function toEntry(e: Entity): WaitlistEntry {
  return {
    id: s(e.rowKey),
    name: s(e.name),
    email: s(e.email),
    orgType: oneOf(ids(ORG_TYPES), e.orgType, 'independent' as const),
    agentStage: oneOf(ids(AGENT_STAGES), e.agentStage, 'not_yet' as const),
    tools: readList(ids(TOOLS), e.tools),
    help: oneOf(ids(HELP_OPTIONS), e.help, 'exploring' as const),
    goal: s(e.goal),
    start: oneOf(ids(START_OPTIONS), e.start, '' as const),
    budget: oneOf(ids(BUDGET_OPTIONS), e.budget, '' as const),
    source: {
      ref: oneOf([...ids(REF_SOURCES), 'other' as const], e.ref, '' as const),
      utmSource: s(e.utmSource),
      utmCampaign: s(e.utmCampaign),
    },
    score: num(e.score),
    tier: oneOf(WAITLIST_TIERS, e.tier, 'cool' as const),
    tags: readList(WAITLIST_TAGS, e.tags),
    status: oneOf(WAITLIST_STATUSES, e.status, 'new' as const),
    outcome: oneOf(WAITLIST_OUTCOMES, e.outcome, '' as const),
    notes: s(e.notes),
    consentAt: s(e.consentAt),
    createdAt: s(e.createdAt),
    updatedAt: s(e.updatedAt),
    submissions: num(e.submissions),
    promotedLeadId: s(e.promotedLeadId),
  };
}

const hasStatus = (err: unknown, status: number): boolean => (err as { statusCode?: number } | null)?.statusCode === status;

export function createWaitlistStore({ table }: { table: WaitlistTableLike }): WaitlistStore {
  async function get(id: string): Promise<WaitlistEntry | null> {
    try {
      return toEntry(await table.getEntity(WAITLIST_PK, id));
    } catch (err) {
      if (hasStatus(err, 404)) return null;
      throw err;
    }
  }

  async function save(entry: WaitlistEntry): Promise<void> {
    await table.upsertEntity(toEntity(entry), 'Replace');
  }

  return {
    get,
    save,

    async upsertSignup(input, scored, nowIso) {
      const id = waitlistId(input.email);
      const { consent: _consent, ...answers } = input;
      const merge = (old: WaitlistEntry | null): WaitlistEntry => ({
        ...answers,
        ...scored,
        id,
        status: old?.status ?? 'new',
        outcome: old?.outcome ?? '',
        notes: old?.notes ?? '',
        promotedLeadId: old?.promotedLeadId ?? '',
        consentAt: nowIso,
        createdAt: old?.createdAt ?? nowIso,
        updatedAt: nowIso,
        submissions: (old?.submissions ?? 0) + 1,
      });

      let old = await get(id);
      if (!old) {
        const first = merge(null);
        try {
          await table.createEntity(toEntity(first));
          return { entry: first, existed: false };
        } catch (err) {
          if (!hasStatus(err, 409)) throw err;
          // A concurrent first sign-up created the row: this one is a repeat.
          old = await get(id);
        }
      }
      const entry = merge(old);
      await save(entry);
      return { entry, existed: true };
    },

    async deleteEntry(id) {
      try {
        await table.deleteEntity(WAITLIST_PK, id);
        return true;
      } catch (err) {
        if (hasStatus(err, 404)) return false;
        throw err;
      }
    },

    async list() {
      const out: WaitlistEntry[] = [];
      for await (const e of table.listEntities({ queryOptions: { filter: `PartitionKey eq '${WAITLIST_PK}'` } })) {
        out.push(toEntry(e));
      }
      return out;
    },
  };
}
