// importLeadRows writes its new rows as one batch (no Azure SDK, no network).
import { describe, expect, it, vi } from 'vitest';
import type { Lead, LeadInput } from '../../shared/outreach.js';
import { importLeadRows } from './leadImport.js';
import type { OutreachStore } from './store.js';

function fakeStore(createLeads: OutreachStore['createLeads']) {
  const unused = () => Promise.reject(new Error('unused'));
  const spy = vi.fn(createLeads);
  const store: OutreachStore = {
    listLeads: () => Promise.resolve([]),
    getLead: unused,
    createLead: unused,
    createLeads: spy,
    saveLead: unused,
    deleteLead: unused,
    listActivities: unused,
    addActivity: unused,
  };
  return { store, spy };
}

const toLead = (input: LeadInput, i: number): Lead => ({ ...input, id: String(i), createdAt: '', updatedAt: '' });
const rows = [{ organization: 'A' }, { organization: '' }, { organization: 'a' }, { organization: 'B' }];
const NOW = '2026-12-01T10:00:00.000Z';

describe('importLeadRows', () => {
  it('creates the valid new rows with one createLeads call', async () => {
    const { store, spy } = fakeStore((inputs) => Promise.resolve(inputs.map(toLead)));
    const r = await importLeadRows(store, rows, NOW);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0].map((l) => l.organization)).toEqual(['A', 'B']);
    expect(r).toMatchObject({ created: 2, skipped: 1, errors: [{ row: 1 }] });
    expect(r.failure).toBeUndefined();
  });

  it('reports every row of a failed batch as an error and imports nothing', async () => {
    const boom = new Error('boom');
    const { store } = fakeStore(() => {
      return Promise.reject(boom);
    });
    const r = await importLeadRows(store, rows, NOW);
    expect(r).toMatchObject({ created: 0, skipped: 1, leads: [] });
    expect(r.errors).toEqual([
      { row: 0, errors: { form: 'not_saved' } },
      { row: 1, errors: { organization: 'required' } },
      { row: 3, errors: { form: 'not_saved' } },
    ]);
    expect(r.failure).toBe(boom);
  });

  it('does not call createLeads when no row is new and valid', async () => {
    const { store, spy } = fakeStore(() => Promise.resolve([]));
    await importLeadRows(store, [{ organization: '' }], NOW);
    expect(spy).not.toHaveBeenCalled();
  });
});
