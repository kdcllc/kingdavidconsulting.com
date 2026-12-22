import { describe, expect, it, vi } from 'vitest';
import { IMPORT_MAX_BYTES, IMPORT_MAX_ROWS } from './outreachContract';
import type { ImportResponse } from './outreachContract';
import { NotAuthorizedError, ApiError } from './api';
import type { ImportRow } from './csv';
import { importBodyBytes, planImportBatches, runImport } from './importer';

const rows = (n: number, extra: Record<string, string> = {}): ImportRow[] =>
  Array.from({ length: n }, (_, i) => ({ line: i + 2, lead: { organization: `Org ${i}`, type: 'business', ...extra } }));

/** A fake importLeads that records each body and fails the test if two calls overlap. */
const sequentialClient = (
  respond: (leads: unknown[], call: number) => ImportResponse = (leads) => ({ created: leads.length, skipped: 0, errors: [] }),
) => {
  let inFlight = 0;
  let maxInFlight = 0;
  const bodies: unknown[][] = [];
  const importLeads = vi.fn(async (leads: unknown[]) => {
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    bodies.push(leads);
    await new Promise((r) => setTimeout(r, 1));
    inFlight -= 1;
    return respond(leads, bodies.length);
  });
  return { importLeads, bodies, maxInFlight: () => maxInFlight };
};

const bodyBytes = (leads: unknown[]) => new TextEncoder().encode(JSON.stringify({ leads })).length;

describe('planImportBatches', () => {
  it('splits 120 small rows into 50/50/20', () => {
    const plan = planImportBatches(rows(120));
    expect(IMPORT_MAX_ROWS).toBe(50);
    expect(plan.batches.map((b) => b.length)).toEqual([50, 50, 20]);
    expect(plan.oversized).toEqual([]);
  });

  it('splits by UTF-8 bytes, not string length, keeping every body within the limit', () => {
    // Hebrew letters are 2 bytes each in UTF-8: 3,000 characters is about 6 KB per row.
    const big = rows(7, { notes: 'ש'.repeat(3000) });
    expect(importBodyBytes(big)).toBeGreaterThan(IMPORT_MAX_BYTES);
    // Measured as UTF-16 length the whole set would fit in one batch, so only a UTF-8 byte count splits it.
    expect(JSON.stringify({ leads: big.map((r) => r.lead) }).length).toBeLessThan(IMPORT_MAX_BYTES);
    const plan = planImportBatches(big);
    expect(plan.batches.length).toBeGreaterThan(1);
    expect(plan.batches.flat()).toEqual(big);
    for (const batch of plan.batches) expect(bodyBytes(batch.map((r) => r.lead))).toBeLessThanOrEqual(IMPORT_MAX_BYTES);
  });

  it('fills a batch exactly up to the byte limit and starts a new one one byte past it', () => {
    const base = rows(2);
    const exact = importBodyBytes(base);
    expect(planImportBatches(base, { maxRows: 50, maxBytes: exact }).batches.map((b) => b.length)).toEqual([2]);
    expect(planImportBatches(base, { maxRows: 50, maxBytes: exact - 1 }).batches.map((b) => b.length)).toEqual([1, 1]);
  });

  it('reports a row too large on its own instead of sending it', () => {
    const list = [...rows(1), { line: 3, lead: { organization: 'Huge', notes: 'x'.repeat(IMPORT_MAX_BYTES) } }, ...rows(1)];
    const plan = planImportBatches(list);
    expect(plan.oversized.map((r) => r.line)).toEqual([3]);
    expect(plan.batches.flat().map((r) => r.lead.organization)).toEqual(['Org 0', 'Org 0']);
  });
});

describe('runImport', () => {
  it('sends 120 rows as 3 sequential calls of 50, 50 and 20 and totals the results', async () => {
    const fake = sequentialClient();
    const progress = vi.fn();
    const summary = await runImport({ importLeads: fake.importLeads }, rows(120), progress);
    expect(fake.importLeads).toHaveBeenCalledTimes(3);
    expect(fake.bodies.map((b) => b.length)).toEqual([50, 50, 20]);
    expect(fake.maxInFlight()).toBe(1);
    expect(summary).toEqual({ created: 120, skipped: 0, errors: [] });
    expect(progress.mock.calls.map(([p]) => p)).toEqual([
      { batch: 1, batches: 3 },
      { batch: 2, batches: 3 },
      { batch: 3, batches: 3 },
    ]);
  });

  it('splits a batch that would exceed IMPORT_MAX_BYTES and never sends a body over it', async () => {
    const fake = sequentialClient();
    const big = rows(7, { notes: 'ש'.repeat(3000) });
    await runImport({ importLeads: fake.importLeads }, big);
    expect(fake.importLeads.mock.calls.length).toBeGreaterThan(1);
    expect(fake.maxInFlight()).toBe(1);
    for (const body of fake.bodies) expect(bodyBytes(body)).toBeLessThanOrEqual(IMPORT_MAX_BYTES);
    expect(fake.bodies.flat()).toHaveLength(7);
  });

  it('maps row errors back to CSV line numbers and reports oversized rows', async () => {
    const list = rows(60);
    list.splice(5, 0, { line: 999, lead: { organization: 'Huge', notes: 'x'.repeat(IMPORT_MAX_BYTES) } });
    const fake = sequentialClient((leads, call) =>
      call === 2
        ? { created: leads.length - 2, skipped: 1, errors: [{ row: 0, errors: { email: 'invalid' } }] }
        : { created: leads.length, skipped: 0, errors: [] },
    );
    const summary = await runImport({ importLeads: fake.importLeads }, list);
    expect(fake.bodies.map((b) => b.length)).toEqual([50, 10]);
    // Row 0 of the second batch is the 51st data row sent: Org 50, on CSV line 52.
    expect(summary.errors).toEqual([
      { line: 52, errors: { email: 'invalid' } },
      { line: 999, errors: { form: 'too_large' } },
    ]);
    expect(summary.created).toBe(58);
    expect(summary.skipped).toBe(1);
  });

  it('stops after a failed batch and counts the rows not sent', async () => {
    let call = 0;
    const importLeads = vi.fn(async (leads: unknown[]) => {
      call += 1;
      if (call === 2) throw new ApiError(500, 'storage failed');
      return { created: leads.length, skipped: 0, errors: [] };
    });
    const summary = await runImport({ importLeads }, rows(120));
    expect(importLeads).toHaveBeenCalledTimes(2);
    expect(summary.created).toBe(50);
    expect(summary.failure).toEqual({ message: 'storage failed', rowsNotSent: 70 });
  });

  it('rethrows NotAuthorizedError', async () => {
    const importLeads = vi.fn(async () => {
      throw new NotAuthorizedError();
    });
    await expect(runImport({ importLeads }, rows(3))).rejects.toBeInstanceOf(NotAuthorizedError);
  });
});
