// Shared lead import core: used by the admin's CSV import (POST outreach/import) and the
// Claude connector's add_leads tool, so both validate and skip duplicates the same way.
import { validateLead, type ImportResponse, type ImportRowError, type Lead, type LeadInput } from '../../shared/outreach.js';
import type { OutreachStore } from './store.js';

/** Runs one store call; the admin handler passes a wrapper that turns failures into StorageFailure. */
export type StoreOp = <T>(name: string, fn: () => Promise<T>) => Promise<T>;

const direct: StoreOp = (_name, fn) => fn();

export interface ImportOutcome extends ImportResponse {
  /** The leads that were created, in row order. */
  leads: Lead[];
  /** What the batch write threw, for the caller to rethrow; absent when it succeeded. */
  failure?: Error;
}

/** Dedupe keys: lowercase email, or (no email) lowercase organization + website. */
export const dedupeKey = (l: Pick<Lead, 'email' | 'organization' | 'website'>): string =>
  l.email ? `email:${l.email.toLowerCase()}` : `org:${l.organization.toLowerCase()}\u0000${l.website.toLowerCase()}`;

/**
 * Validates rows one by one and creates the valid ones in one batch. A row that duplicates an existing
 * lead or an earlier row is skipped. `defaultSource` fills in `source` when a row leaves it empty.
 * If the batch write fails nothing is stored and every row in it is reported in `errors`.
 */
export async function importLeadRows(
  store: OutreachStore,
  rows: readonly unknown[],
  nowIso: string,
  opts: { op?: StoreOp; defaultSource?: string } = {},
): Promise<ImportOutcome> {
  const op = opts.op ?? direct;
  const existing = await op('listLeads', () => store.listLeads());
  const seen = new Set<string>();
  for (const l of existing) {
    if (l.email) seen.add(dedupeKey(l));
    seen.add(dedupeKey({ email: '', organization: l.organization, website: l.website }));
  }
  const result: ImportOutcome = { created: 0, skipped: 0, errors: [], leads: [] };
  const fresh: { row: number; input: LeadInput }[] = [];
  for (let row = 0; row < rows.length; row++) {
    const v = validateLead(rows[row]);
    if (!v.ok) {
      const e: ImportRowError = { row, errors: v.errors };
      result.errors.push(e);
      continue;
    }
    const input = opts.defaultSource && !v.value.source ? { ...v.value, source: opts.defaultSource } : v.value;
    const key = dedupeKey(input);
    if (seen.has(key)) {
      result.skipped += 1;
      continue;
    }
    seen.add(key);
    if (input.email) seen.add(dedupeKey({ ...input, email: '' }));
    fresh.push({ row, input });
  }
  if (fresh.length === 0) return result;
  try {
    result.leads = await op('importLeads', () =>
      store.createLeads(
        fresh.map((f) => f.input),
        nowIso,
      ),
    );
    result.created = result.leads.length;
  } catch (err) {
    result.failure = err instanceof Error ? err : new Error('import failed', { cause: err });
    result.errors.push(...fresh.map(({ row }): ImportRowError => ({ row, errors: { form: 'not_saved' } })));
    result.errors.sort((a, b) => a.row - b.row);
  }
  return result;
}
