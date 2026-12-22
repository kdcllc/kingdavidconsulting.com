// Splits mapped CSV rows into import batches and sends them one after another.
import { IMPORT_MAX_BYTES, IMPORT_MAX_ROWS } from './outreachContract';
import type { ImportRequest, ValidationErrors } from './outreachContract';
import { SignedOutError, NotAuthorizedError } from './api';
import type { OutreachClient } from './api';
import type { ImportRow } from './csv';

const encoder = new TextEncoder();

/** UTF-8 byte length of a string. */
export const utf8Bytes = (s: string): number => encoder.encode(s).length;

/** UTF-8 byte length of the JSON body sent for these rows. */
export const importBodyBytes = (rows: readonly ImportRow[]): number => {
  const body: ImportRequest = { leads: rows.map((r) => r.lead) };
  return utf8Bytes(JSON.stringify(body));
};

export interface ImportPlan {
  batches: ImportRow[][];
  /** Rows whose body alone exceeds the byte limit; never sent. */
  oversized: ImportRow[];
}

export interface BatchLimits {
  maxRows: number;
  maxBytes: number;
}

const EMPTY_BODY_BYTES = utf8Bytes(JSON.stringify({ leads: [] }));

/**
 * Greedily pack rows into batches of at most `maxRows` rows whose JSON body is at most
 * `maxBytes` UTF-8 bytes. A row too large on its own is reported in `oversized`.
 */
export function planImportBatches(
  rows: readonly ImportRow[],
  limits: BatchLimits = { maxRows: IMPORT_MAX_ROWS, maxBytes: IMPORT_MAX_BYTES },
): ImportPlan {
  const batches: ImportRow[][] = [];
  const oversized: ImportRow[] = [];
  let current: ImportRow[] = [];
  let currentBytes = EMPTY_BODY_BYTES;

  for (const row of rows) {
    const rowBytes = utf8Bytes(JSON.stringify(row.lead));
    if (EMPTY_BODY_BYTES + rowBytes > limits.maxBytes) {
      oversized.push(row);
      continue;
    }
    // Each row after the first adds a comma separator.
    const added = rowBytes + (current.length > 0 ? 1 : 0);
    if (current.length >= limits.maxRows || currentBytes + added > limits.maxBytes) {
      batches.push(current);
      current = [];
      currentBytes = EMPTY_BODY_BYTES;
    }
    currentBytes += rowBytes + (current.length > 0 ? 1 : 0);
    current.push(row);
  }
  if (current.length > 0) batches.push(current);
  return { batches, oversized };
}

export interface ImportLineError {
  /** 1-based CSV line on which the row starts. */
  line: number;
  errors: ValidationErrors;
}

export interface ImportSummary {
  created: number;
  skipped: number;
  errors: ImportLineError[];
  /** Set when a batch failed; later batches were not sent. */
  failure?: { message: string; rowsNotSent: number };
}

export interface ImportProgress {
  batch: number;
  batches: number;
}

/**
 * Send the rows in batches, strictly one after another, and total the results.
 * Row errors are mapped back to CSV line numbers. Signed-out and not-authorized errors are rethrown.
 */
export async function runImport(
  client: Pick<OutreachClient, 'importLeads'>,
  rows: readonly ImportRow[],
  onProgress?: (progress: ImportProgress) => void,
  limits?: BatchLimits,
): Promise<ImportSummary> {
  const { batches, oversized } = planImportBatches(rows, limits);
  const summary: ImportSummary = {
    created: 0,
    skipped: 0,
    errors: oversized.map((row) => ({ line: row.line, errors: { form: 'too_large' } })),
  };

  for (let b = 0; b < batches.length; b += 1) {
    const batch = batches[b];
    if (!batch) continue;
    onProgress?.({ batch: b + 1, batches: batches.length });
    try {
      const result = await client.importLeads(batch.map((r) => r.lead));
      summary.created += Number(result.created) || 0;
      summary.skipped += Number(result.skipped) || 0;
      for (const e of Array.isArray(result.errors) ? result.errors : []) {
        const row = batch[e.row];
        summary.errors.push({ line: row ? row.line : 0, errors: e.errors ?? {} });
      }
    } catch (err) {
      if (err instanceof SignedOutError || err instanceof NotAuthorizedError) throw err;
      const rowsNotSent = batches.slice(b).reduce((n, x) => n + x.length, 0);
      summary.failure = { message: err instanceof Error ? err.message : 'Import failed', rowsNotSent };
      break;
    }
  }
  summary.errors.sort((a, b) => a.line - b.line);
  return summary;
}
