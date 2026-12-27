// Batch behavior of the outreach store over a recording fake table (no Azure SDK, no network).
import type { TransactionAction } from '@azure/data-tables';
import { describe, expect, it, vi } from 'vitest';
import type { LeadInput } from '../../shared/outreach.js';
import { createOutreachStore, LEAD_PK, type Entity, type OutreachTableLike } from './store.js';

const LEAD_ID = '11111111-2222-4333-8444-555555555555';

/** Enforces the Table Storage batch rules and applies a batch all-or-nothing. */
function fakeTable(name: string, ops: string[]) {
  const rows = new Map<string, Entity>();
  const key = (pk: unknown, rk: unknown) => `${String(pk)}|${String(rk)}`;
  const state: { failOnBatch?: number; batches: number } = { batches: 0 };
  const table: OutreachTableLike = {
    getEntity(pk, rk) {
      return Promise.resolve({ ...rows.get(key(pk, rk)) });
    },
    upsertEntity(e) {
      ops.push(`${name}:upsert`);
      rows.set(key(e.partitionKey, e.rowKey), { ...e });
      return Promise.resolve();
    },
    deleteEntity(pk, rk) {
      ops.push(`${name}:delete`);
      rows.delete(key(pk, rk));
      return Promise.resolve();
    },
    listEntities({ queryOptions: { filter } }) {
      return (async function* () {
        await Promise.resolve();
        for (const e of [...rows.values()]) if (filter === `PartitionKey eq '${String(e.partitionKey)}'`) yield { ...e };
      })();
    },
    submitTransaction(actions: TransactionAction[]) {
      state.batches += 1;
      ops.push(`${name}:batch:${actions.length}`);
      if (state.failOnBatch === state.batches) return Promise.reject(Object.assign(new Error('boom'), { statusCode: 503 }));
      if (actions.length === 0 || actions.length > 100) return Promise.reject(new Error('invalid batch size'));
      if (new Set(actions.map(([, e]) => e.partitionKey)).size !== 1) return Promise.reject(new Error('mixed partitions'));
      for (const [kind, e] of actions) {
        if (kind === 'delete') rows.delete(key(e.partitionKey, e.rowKey));
        else rows.set(key(e.partitionKey, e.rowKey), { ...e });
      }
      return Promise.resolve();
    },
  };
  return { table, rows, state };
}

function setup() {
  const ops: string[] = [];
  const leads = fakeTable('leads', ops);
  const activities = fakeTable('activities', ops);
  const store = createOutreachStore({ leads: leads.table, activities: activities.table });
  return { ops, leads, activities, store };
}

const input = (n: number): LeadInput => ({
  organization: `Org ${n}`,
  type: 'business',
  contactName: '',
  email: '',
  website: '',
  country: '',
  status: 'new',
  notes: '',
  lastContactedAt: '',
  nextFollowUpAt: '',
  source: '',
});

const fifty = Array.from({ length: 50 }, (_, i) => input(i));
const NOW = '2026-12-01T10:00:00.000Z';

function seedActivities(rows: Map<string, Entity>, count: number): void {
  for (let i = 0; i < count; i++) rows.set(`${LEAD_ID}|a${i}`, { partitionKey: LEAD_ID, rowKey: `a${i}` });
}

describe('createLeads', () => {
  it('writes 50 leads in exactly 1 batch', async () => {
    const { ops, leads, store } = setup();
    const created = await store.createLeads(fifty, NOW);
    expect(ops).toEqual(['leads:batch:50']);
    expect(created.map((l) => l.organization)).toEqual(fifty.map((l) => l.organization));
    expect(created[0]).toMatchObject({ createdAt: NOW, updatedAt: NOW });
    expect([...leads.rows.keys()].sort()).toEqual(created.map((l) => `${LEAD_PK}|${l.id}`).sort());
  });

  it('rejects and leaves no leads when the batch fails', async () => {
    const { leads, store } = setup();
    leads.state.failOnBatch = 1;
    await expect(store.createLeads(fifty, NOW)).rejects.toThrow('boom');
    expect(leads.rows.size).toBe(0);
  });

  it('writes exactly 100 leads in one batch', async () => {
    const { ops, store } = setup();
    const hundred = Array.from({ length: 100 }, (_, i) => input(i));
    expect(await store.createLeads(hundred, NOW)).toHaveLength(100);
    expect(ops).toEqual(['leads:batch:100']);
  });

  it('rejects 101 leads with a RangeError before any table call', async () => {
    const { ops, leads, store } = setup();
    const tooMany = Array.from({ length: 101 }, (_, i) => input(i));
    const submit = vi.spyOn(leads.table, 'submitTransaction');
    const rejection = store.createLeads(tooMany, NOW);
    await expect(rejection).rejects.toThrow(RangeError);
    await expect(rejection).rejects.toThrow('createLeads accepts at most 100 leads per batch');
    expect(submit).not.toHaveBeenCalled();
    expect(ops).toEqual([]);
  });

  it('makes no table call for no inputs', async () => {
    const { ops, store } = setup();
    expect(await store.createLeads([], NOW)).toEqual([]);
    expect(ops).toEqual([]);
  });
});

describe('deleteLead', () => {
  it.each([
    [0, []],
    [100, ['activities:batch:100']],
    [101, ['activities:batch:100', 'activities:batch:1']],
    [250, ['activities:batch:100', 'activities:batch:100', 'activities:batch:50']],
  ])('%i activities: batches of at most 100, then the lead row last', async (count, batches) => {
    const { ops, activities, store } = setup();
    seedActivities(activities.rows, count);
    await store.deleteLead(LEAD_ID);
    expect(ops).toEqual([...batches, 'leads:delete']);
    expect(activities.rows.size).toBe(0);
  });

  it('keeps the lead row when a batch fails, and a retry completes the delete', async () => {
    const { ops, activities, store } = setup();
    seedActivities(activities.rows, 250);
    activities.state.failOnBatch = 2;
    await expect(store.deleteLead(LEAD_ID)).rejects.toThrow('boom');
    expect(ops).not.toContain('leads:delete');
    expect(activities.rows.size).toBe(150);
    ops.length = 0;
    await store.deleteLead(LEAD_ID);
    expect(ops).toEqual(['activities:batch:100', 'activities:batch:50', 'leads:delete']);
    expect(activities.rows.size).toBe(0);
  });
});

describe('fake batch rules', () => {
  it('rejects mixed partitions and writes nothing', async () => {
    const { leads } = setup();
    await expect(
      leads.table.submitTransaction([
        ['create', { partitionKey: 'a', rowKey: '1' }],
        ['create', { partitionKey: 'b', rowKey: '2' }],
      ]),
    ).rejects.toThrow('mixed partitions');
    expect(leads.rows.size).toBe(0);
  });
});
