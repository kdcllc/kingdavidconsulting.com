// CSV parsing (RFC 4180), writing (with formula-injection guard) and mapping rows to lead inputs.
import { CSV_HEADER_ALIASES, normalizeType } from './outreachContract';
import type { Lead, LeadInput, LeadType } from './outreachContract';

/** One CSV record and the 1-based physical line on which it starts. */
export interface CsvRecord {
  line: number;
  fields: string[];
}

/**
 * Parse CSV text into records. Handles a leading BOM, quoted fields with escaped quotes ("")
 * and embedded commas/line breaks, and CRLF, LF or CR record separators. A trailing line
 * break does not add an empty record.
 */
export function parseCsvRecords(text: string): CsvRecord[] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const records: CsvRecord[] = [];
  let fields: string[] = [];
  let field = '';
  let inQuotes = false;
  let line = 1;
  let recordLine = 1;
  let i = 0;
  const n = src.length;

  const endRecord = () => {
    fields.push(field);
    records.push({ line: recordLine, fields });
    fields = [];
    field = '';
  };

  while (i < n) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      if (ch === '\r' || ch === '\n') {
        // Keep the embedded line break as written, counting it once.
        if (ch === '\r' && src[i + 1] === '\n') {
          field += '\r\n';
          i += 2;
        } else {
          field += ch;
          i += 1;
        }
        line += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }
    if (ch === '"' && field === '') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === ',') {
      fields.push(field);
      field = '';
      i += 1;
      continue;
    }
    if (ch === '\r' || ch === '\n') {
      endRecord();
      i += ch === '\r' && src[i + 1] === '\n' ? 2 : 1;
      line += 1;
      recordLine = line;
      continue;
    }
    field += ch;
    i += 1;
  }
  // Last record without a trailing line break (or an unterminated quoted field).
  if (field !== '' || fields.length > 0 || inQuotes) endRecord();
  return records;
}

/** Parse CSV text into rows of fields. */
export function parseCsv(text: string): string[][] {
  return parseCsvRecords(text).map((r) => r.fields);
}

/** Columns written by leadsToCsv, in order. The headers are accepted again by the importer. */
export const CSV_EXPORT_COLUMNS: ReadonlyArray<{ key: keyof Lead; header: string }> = [
  { key: 'organization', header: 'organization' },
  { key: 'type', header: 'type' },
  { key: 'contactName', header: 'contact name' },
  { key: 'email', header: 'email' },
  { key: 'website', header: 'website' },
  { key: 'country', header: 'country' },
  { key: 'status', header: 'status' },
  { key: 'notes', header: 'notes' },
  { key: 'lastContactedAt', header: 'last contacted' },
  { key: 'nextFollowUpAt', header: 'next follow-up' },
  { key: 'source', header: 'source' },
  { key: 'id', header: 'id' },
  { key: 'createdAt', header: 'created at' },
  { key: 'updatedAt', header: 'updated at' },
];

/** Characters that make spreadsheet apps treat a cell as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

/** Escape one cell: prefix formula starters with ', then quote when needed (RFC 4180). */
export function csvCell(value: string): string {
  let v = value ?? '';
  if (FORMULA_START.test(v)) v = `'${v}`;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Write leads as CSV (header row, CRLF line endings). */
export function leadsToCsv(leads: readonly Lead[]): string {
  const lines = [CSV_EXPORT_COLUMNS.map((c) => csvCell(c.header)).join(',')];
  for (const lead of leads) {
    lines.push(CSV_EXPORT_COLUMNS.map((c) => csvCell(String(lead[c.key] ?? ''))).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

/** One data row ready for the import API, with its CSV line number. */
export interface ImportRow {
  line: number;
  /** Plain record sent to the API; the server validates and normalizes it. */
  lead: Record<string, string>;
}

export interface MappedImport {
  rows: ImportRow[];
  /** True when no header column maps to `organization` (every row would be rejected). */
  missingOrganization: boolean;
  /** Header cells that match no lead field (ignored). */
  unknownHeaders: string[];
}

const normalizeHeader = (h: string): string =>
  h
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, ' ');

const HEADER_TO_FIELD: ReadonlyMap<string, keyof LeadInput> = new Map(
  (Object.entries(CSV_HEADER_ALIASES) as [keyof LeadInput, string[]][]).flatMap(([field, aliases]) =>
    aliases.map((alias) => [normalizeHeader(alias), field] as const),
  ),
);

/** Map a type cell; blank or unknown values use the chosen default type. */
function mapType(cell: string, defaultType: LeadType): LeadType {
  const t = normalizeType(cell);
  if (t) return t;
  const compact = cell
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  if (compact === 'nonprofit') return 'nonprofit';
  return defaultType;
}

/**
 * Map CSV rows (the first row is the header) to plain lead records for the import API.
 * Headers match CSV_HEADER_ALIASES case-insensitively. Type maps through normalizeType and falls
 * back to `defaultType`; status is sent as written (blank is omitted) so the server validates it.
 * Blank rows are dropped. Plain string rows get line numbers from their position.
 */
export function rowsToLeadInputs(rows: ReadonlyArray<CsvRecord | readonly string[]>, defaultType: LeadType): MappedImport {
  const records: CsvRecord[] = rows.map((r, i) =>
    Array.isArray(r) ? { line: i + 1, fields: [...(r as readonly string[])] } : (r as CsvRecord),
  );
  const [header, ...data] = records;
  if (!header) return { rows: [], missingOrganization: true, unknownHeaders: [] };

  const columns = new Map<keyof LeadInput, number>();
  const unknownHeaders: string[] = [];
  header.fields.forEach((cell, index) => {
    const field = HEADER_TO_FIELD.get(normalizeHeader(cell));
    if (!field) {
      if (cell.trim()) unknownHeaders.push(cell.trim());
      return;
    }
    if (!columns.has(field)) columns.set(field, index);
  });

  const out: ImportRow[] = [];
  for (const record of data) {
    if (record.fields.every((f) => f.trim() === '')) continue;
    const lead: Record<string, string> = {};
    for (const [field, index] of columns) {
      const cell = (record.fields[index] ?? '').trim();
      if (field === 'type') continue;
      if (field === 'status') {
        if (cell) lead.status = cell;
        continue;
      }
      lead[field] = cell;
    }
    const typeIndex = columns.get('type');
    lead.type = mapType(typeIndex === undefined ? '' : (record.fields[typeIndex] ?? ''), defaultType);
    out.push({ line: record.line, lead });
  }
  return { rows: out, missingOrganization: !columns.has('organization'), unknownHeaders };
}
