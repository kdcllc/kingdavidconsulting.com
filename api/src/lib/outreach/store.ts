// Table Storage persistence for outreach leads and activities. SDK-free: each table is a TableClient subset.
//
//   outreachleads       PartitionKey 'lead',   RowKey <lead uuid>
//   outreachactivities  PartitionKey <leadId>, RowKey <YYYY-MM-DD>_<activity uuid>
import { randomUUID } from 'node:crypto';
import type { TableClient, TransactionAction } from '@azure/data-tables';
import {
  ACTIVITY_KINDS,
  DEFAULT_LEAD_STATUS,
  DEFAULT_LEAD_TYPE,
  LEAD_STATUSES,
  LEAD_TYPES,
  type Activity,
  type ActivityInput,
  type ActivityKind,
  type Lead,
  type LeadInput,
  type LeadStatus,
  type LeadType,
} from '../../shared/outreach.js';

export const LEADS_TABLE = 'outreachleads';
export const ACTIVITIES_TABLE = 'outreachactivities';
export const LEAD_PK = 'lead';

/** Table Storage's limit on actions in one transaction (all on one PartitionKey). */
const MAX_BATCH_ACTIONS = 100;

export type Entity = Record<string, unknown>;

export interface OutreachTableLike {
  getEntity(...a: Parameters<TableClient['getEntity']>): Promise<Entity>;
  upsertEntity(entity: Entity, mode?: Parameters<TableClient['upsertEntity']>[1]): Promise<unknown>;
  deleteEntity(...a: Parameters<TableClient['deleteEntity']>): Promise<unknown>;
  listEntities(options: { queryOptions: { filter: string } } & Parameters<TableClient['listEntities']>[0]): AsyncIterable<Entity>;
  /** All-or-nothing; every action must share one PartitionKey, at most 100 actions. */
  submitTransaction(actions: TransactionAction[]): Promise<unknown>;
}

export interface OutreachStore {
  listLeads(): Promise<Lead[]>;
  /** null when the lead does not exist (404); any other table error is thrown. */
  getLead(id: string): Promise<Lead | null>;
  /** Stores a new lead with a fresh uuid; createdAt = updatedAt = nowIso. */
  createLead(input: LeadInput, nowIso: string): Promise<Lead>;
  /** Stores new leads like createLead, all in one transaction: either all are written or none. */
  createLeads(inputs: LeadInput[], nowIso: string): Promise<Lead[]>;
  /** Replaces a lead (known fields only). */
  saveLead(lead: Lead): Promise<void>;
  /** Deletes all of the lead's activities (in batches), then the lead. Safe to retry after a failure. */
  deleteLead(id: string): Promise<void>;
  listActivities(leadId: string): Promise<Activity[]>;
  /** Stores a new activity with a fresh uuid; createdAt = nowIso. */
  addActivity(leadId: string, input: ActivityInput, nowIso: string): Promise<Activity>;
}

/** Lead fields stored as entity properties (id is the RowKey). */
const LEAD_FIELDS = [
  'organization',
  'type',
  'contactName',
  'email',
  'website',
  'country',
  'status',
  'notes',
  'lastContactedAt',
  'nextFollowUpAt',
  'source',
  'createdAt',
  'updatedAt',
] as const satisfies readonly (keyof Lead)[];

const s = (v: unknown): string => (typeof v === 'string' ? v : '');

/** OData string literal: single quotes doubled. */
const lit = (v: string): string => `'${v.replace(/'/g, "''")}'`;

const isNotFound = (err: unknown): boolean => (err as { statusCode?: number } | null)?.statusCode === 404;

export function leadToEntity(lead: Lead): Entity {
  const e: Entity = { partitionKey: LEAD_PK, rowKey: lead.id };
  for (const f of LEAD_FIELDS) e[f] = s(lead[f]);
  return e;
}

export function entityToLead(e: Entity): Lead {
  const type = s(e.type);
  const status = s(e.status);
  return {
    id: s(e.rowKey),
    organization: s(e.organization),
    type: (LEAD_TYPES as readonly string[]).includes(type) ? (type as LeadType) : DEFAULT_LEAD_TYPE,
    contactName: s(e.contactName),
    email: s(e.email),
    website: s(e.website),
    country: s(e.country),
    status: (LEAD_STATUSES as readonly string[]).includes(status) ? (status as LeadStatus) : DEFAULT_LEAD_STATUS,
    notes: s(e.notes),
    lastContactedAt: s(e.lastContactedAt),
    nextFollowUpAt: s(e.nextFollowUpAt),
    source: s(e.source),
    createdAt: s(e.createdAt),
    updatedAt: s(e.updatedAt),
  };
}

export const activityRowKey = (a: Pick<Activity, 'date' | 'id'>): string => `${a.date}_${a.id}`;

export function activityToEntity(a: Activity): Entity {
  return {
    partitionKey: a.leadId,
    rowKey: activityRowKey(a),
    id: a.id,
    kind: a.kind,
    date: a.date,
    summary: a.summary,
    createdAt: a.createdAt,
  };
}

export function entityToActivity(e: Entity): Activity {
  const rowKey = s(e.rowKey);
  const kind = s(e.kind);
  const sep = rowKey.indexOf('_');
  return {
    id: s(e.id) || (sep >= 0 ? rowKey.slice(sep + 1) : rowKey),
    leadId: s(e.partitionKey),
    kind: (ACTIVITY_KINDS as readonly string[]).includes(kind) ? (kind as ActivityKind) : 'note',
    date: s(e.date) || (sep >= 0 ? rowKey.slice(0, sep) : ''),
    summary: s(e.summary),
    createdAt: s(e.createdAt),
  };
}

export function createOutreachStore(opts: {
  leads: OutreachTableLike;
  activities: OutreachTableLike;
  newId?: () => string;
}): OutreachStore {
  const { leads, activities } = opts;
  const newId = opts.newId ?? (() => randomUUID());

  async function listActivityEntities(leadId: string): Promise<Entity[]> {
    const out: Entity[] = [];
    for await (const e of activities.listEntities({ queryOptions: { filter: `PartitionKey eq ${lit(leadId)}` } })) {
      out.push(e);
    }
    return out;
  }

  return {
    async listLeads() {
      const out: Lead[] = [];
      for await (const e of leads.listEntities({ queryOptions: { filter: `PartitionKey eq ${lit(LEAD_PK)}` } })) {
        out.push(entityToLead(e));
      }
      return out;
    },

    async getLead(id) {
      try {
        return entityToLead(await leads.getEntity(LEAD_PK, id));
      } catch (err) {
        if (isNotFound(err)) return null;
        throw err;
      }
    },

    async createLead(input, nowIso) {
      const lead: Lead = { ...input, id: newId(), createdAt: nowIso, updatedAt: nowIso };
      await leads.upsertEntity(leadToEntity(lead), 'Replace');
      return entityToLead(leadToEntity(lead));
    },

    async createLeads(inputs, nowIso) {
      if (inputs.length === 0) return [];
      if (inputs.length > MAX_BATCH_ACTIONS) {
        throw new RangeError(`createLeads accepts at most ${MAX_BATCH_ACTIONS} leads per batch`);
      }
      const created = inputs.map((input): Lead => ({ ...input, id: newId(), createdAt: nowIso, updatedAt: nowIso }));
      await leads.submitTransaction(
        created.map((lead): TransactionAction => ['create', { ...leadToEntity(lead), partitionKey: LEAD_PK, rowKey: lead.id }]),
      );
      return created.map((lead) => entityToLead(leadToEntity(lead)));
    },

    async saveLead(lead) {
      await leads.upsertEntity(leadToEntity(lead), 'Replace');
    },

    async deleteLead(id) {
      const actions = (await listActivityEntities(id)).map((e): TransactionAction => ['delete', { partitionKey: id, rowKey: s(e.rowKey) }]);
      for (let i = 0; i < actions.length; i += MAX_BATCH_ACTIONS) {
        await activities.submitTransaction(actions.slice(i, i + MAX_BATCH_ACTIONS));
      }
      await leads.deleteEntity(LEAD_PK, id);
    },

    async listActivities(leadId) {
      return (await listActivityEntities(leadId)).map(entityToActivity);
    },

    async addActivity(leadId, input, nowIso) {
      const activity: Activity = {
        id: newId(),
        leadId,
        kind: input.kind,
        date: input.date,
        summary: input.summary,
        createdAt: nowIso,
      };
      await activities.upsertEntity(activityToEntity(activity), 'Replace');
      return activity;
    },
  };
}
