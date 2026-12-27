import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { scoreWaitlist, type WaitlistInput } from '../../shared/waitlist.js';
import { createWaitlistStore, WAITLIST_PK, WAITLIST_TABLE, type Entity, type WaitlistTableLike } from './store.js';

function fakeTable() {
  const rows = new Map<string, Entity>();
  const table: WaitlistTableLike = {
    getEntity(_pk, rk) {
      const e = rows.get(rk);
      if (!e) return Promise.reject(Object.assign(new Error('nf'), { statusCode: 404 }));
      return Promise.resolve({ ...e });
    },
    upsertEntity(e) {
      rows.set(String(e.rowKey), { ...e });
      return Promise.resolve();
    },
    createEntity(e) {
      if (rows.has(String(e.rowKey))) return Promise.reject(Object.assign(new Error('conflict'), { statusCode: 409 }));
      rows.set(String(e.rowKey), { ...e });
      return Promise.resolve();
    },
    deleteEntity(_pk, rk) {
      if (!rows.delete(String(rk))) return Promise.reject(Object.assign(new Error('nf'), { statusCode: 404 }));
      return Promise.resolve();
    },
    async *listEntities() {
      await Promise.resolve();
      yield* rows.values();
    },
  };
  return { rows, table };
}

const input: WaitlistInput = {
  name: 'Ada',
  email: 'ada@example.com',
  orgType: 'biz_1_50',
  agentStage: 'experimenting',
  tools: ['cursor', 'azure'],
  help: 'workshop',
  goal: 'Ship',
  start: 'later',
  budget: '',
  consent: true,
  source: { ref: 'blog', utmSource: 'u', utmCampaign: 'c' },
};
const scored = scoreWaitlist(input);

describe('waitlist store', () => {
  it('names its table and partition', () => {
    expect([WAITLIST_TABLE, WAITLIST_PK]).toEqual(['waitlist', 'entry']);
  });

  it('creates a new row with default admin fields and reads it back', async () => {
    const { rows, table } = fakeTable();
    const store = createWaitlistStore({ table });
    const { entry, existed } = await store.upsertSignup(input, scored, 'T1');
    expect(existed).toBe(false);
    expect(entry).toMatchObject({ status: 'new', outcome: '', notes: '', promotedLeadId: '', submissions: 1, consentAt: 'T1' });
    expect(entry.id).toBe(createHash('sha256').update('ada@example.com').digest('hex'));
    expect(rows.get(entry.id)).toMatchObject({ partitionKey: 'entry', tools: '["cursor","azure"]', tags: '[]', ref: 'blog' });
    expect(await store.get(entry.id)).toEqual(entry);
    expect(await store.list()).toEqual([entry]);
  });

  it('updates the same row, keeping admin fields, for the same email in another case', async () => {
    const { rows, table } = fakeTable();
    const store = createWaitlistStore({ table });
    const first = (await store.upsertSignup(input, scored, 'T1')).entry;
    await store.save({ ...first, status: 'contacted', outcome: 'pilot', notes: 'n', promotedLeadId: 'L1' });
    const next: WaitlistInput = { ...input, email: '  ADA@Example.com ', orgType: 'ministry', goal: 'New goal' };
    const { entry, existed } = await store.upsertSignup(next, scoreWaitlist(next), 'T2');
    expect(existed).toBe(true);
    expect(rows.size).toBe(1);
    expect(entry).toMatchObject({
      id: first.id,
      createdAt: 'T1',
      updatedAt: 'T2',
      consentAt: 'T2',
      status: 'contacted',
      outcome: 'pilot',
      notes: 'n',
      promotedLeadId: 'L1',
      goal: 'New goal',
      tags: ['ministry'],
      score: scoreWaitlist(next).score,
      submissions: 2,
    });
  });

  it('treats a create conflict as a repeat sign-up, merging into the row that won', async () => {
    const { rows, table } = fakeTable();
    const store = createWaitlistStore({ table });
    const create = table.createEntity.bind(table);
    table.createEntity = async (e) => {
      await create({ ...e, createdAt: 'T0', status: 'contacted', submissions: 1 }); // the concurrent winner
      await create(e);
    };
    const { entry, existed } = await store.upsertSignup(input, scored, 'T1');
    expect(existed).toBe(true);
    expect(rows.size).toBe(1);
    expect(entry).toMatchObject({ createdAt: 'T0', updatedAt: 'T1', status: 'contacted', submissions: 2 });
    expect(await store.get(entry.id)).toEqual(entry);
  });

  it('throws a create error other than 409 without writing', async () => {
    const { rows, table } = fakeTable();
    table.createEntity = () => Promise.reject(Object.assign(new Error('boom'), { statusCode: 500 }));
    await expect(createWaitlistStore({ table }).upsertSignup(input, scored, 'T1')).rejects.toThrow('boom');
    expect(rows.size).toBe(0);
  });

  it('deletes an entry, answers false for a missing one and throws other errors', async () => {
    const { rows, table } = fakeTable();
    const store = createWaitlistStore({ table });
    const { entry } = await store.upsertSignup(input, scored, 'T1');
    expect(await store.deleteEntry(entry.id)).toBe(true);
    expect(rows.size).toBe(0);
    expect(await store.deleteEntry(entry.id)).toBe(false);
    table.deleteEntity = () => Promise.reject(Object.assign(new Error('boom'), { statusCode: 500 }));
    await expect(store.deleteEntry(entry.id)).rejects.toThrow('boom');
  });

  it('reads corrupt tools and tags as empty lists', async () => {
    const { rows, table } = fakeTable();
    rows.set('x', { rowKey: 'x', tools: '{nope', tags: '"ministry"' });
    expect(await createWaitlistStore({ table }).get('x')).toMatchObject({ tools: [], tags: [] });
  });

  it('returns null on 404 and throws other errors', async () => {
    const { table } = fakeTable();
    const store = createWaitlistStore({ table });
    expect(await store.get('missing')).toBeNull();
    table.getEntity = () => Promise.reject(Object.assign(new Error('boom'), { statusCode: 500 }));
    await expect(store.get('x')).rejects.toThrow('boom');
  });
});
