import { describe, expect, it } from 'vitest';
import { CSV_EXPORT_COLUMNS, csvCell, leadsToCsv, parseCsv, parseCsvRecords, rowsToLeadInputs } from './csv';
import type { Lead } from './outreachContract';
import { defined } from '../test/defined';

const lead = (overrides: Partial<Lead> = {}): Lead => ({
  id: 'id-1',
  organization: 'Beth Shalom',
  type: 'ministry',
  contactName: 'Dana Levi',
  email: 'dana@example.org',
  website: 'https://example.org',
  country: 'Israel',
  status: 'new',
  notes: '',
  lastContactedAt: '',
  nextFollowUpAt: '2026-12-20',
  source: 'list',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
  ...overrides,
});

describe('parseCsv', () => {
  it('parses quoted fields, escaped quotes, embedded commas and line breaks', () => {
    const text = 'a,b,c\r\n"x, y","say ""hi""","line1\nline2"\r\nplain,,end\r\n';
    expect(parseCsv(text)).toEqual([
      ['a', 'b', 'c'],
      ['x, y', 'say "hi"', 'line1\nline2'],
      ['plain', '', 'end'],
    ]);
  });

  it('strips a BOM and accepts LF, CRLF and CR separators without a trailing empty record', () => {
    expect(parseCsv('﻿h1,h2\nv1,v2')).toEqual([
      ['h1', 'h2'],
      ['v1', 'v2'],
    ]);
    expect(parseCsv('a\r\nb\rc\n')).toEqual([['a'], ['b'], ['c']]);
    expect(parseCsv('')).toEqual([]);
  });

  it('keeps a CRLF inside quotes and reports the line each record starts on', () => {
    const records = parseCsvRecords('h\r\n"one\r\ntwo"\r\nthree\r\n');
    expect(records).toEqual([
      { line: 1, fields: ['h'] },
      { line: 2, fields: ['one\r\ntwo'] },
      { line: 4, fields: ['three'] },
    ]);
  });
});

describe('csvCell / leadsToCsv', () => {
  it('quotes only when needed', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
  });

  it("prefixes cells that start with =, +, - or @ with ' to block formula injection", () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(csvCell('+1 555')).toBe("'+1 555");
    expect(csvCell('-2')).toBe("'-2");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('a=b')).toBe('a=b');
  });

  it('round-trips leads with quotes, commas, newlines and formula prefixes', () => {
    const leads = [
      lead(),
      lead({
        id: 'id-2',
        organization: 'Acme, "The" Company',
        notes: 'Met at conference.\nFollow up in "Q1".',
        contactName: '=cmd|calc',
        country: '',
        status: 'do_not_contact',
        type: 'business',
      }),
    ];
    const csv = leadsToCsv(leads);
    expect(csv.endsWith('\r\n')).toBe(true);
    const rows = parseCsv(csv);
    expect(rows[0]).toEqual(CSV_EXPORT_COLUMNS.map((c) => c.header));
    expect(rows).toHaveLength(3);
    const col = (key: keyof Lead) => CSV_EXPORT_COLUMNS.findIndex((c) => c.key === key);
    expect(defined(rows[1])[col('organization')]).toBe('Beth Shalom');
    expect(defined(rows[2])[col('organization')]).toBe('Acme, "The" Company');
    expect(defined(rows[2])[col('notes')]).toBe('Met at conference.\nFollow up in "Q1".');
    expect(defined(rows[2])[col('contactName')]).toBe("'=cmd|calc");
    expect(defined(rows[2])[col('status')]).toBe('do_not_contact');
    expect(defined(rows[2])[col('id')]).toBe('id-2');

    // The exported headers map back onto the lead fields on import.
    const mapped = rowsToLeadInputs(parseCsvRecords(csv), 'partner');
    expect(mapped.missingOrganization).toBe(false);
    expect(mapped.unknownHeaders).toEqual(['id', 'created at', 'updated at']);
    expect(defined(mapped.rows[1]).lead).toMatchObject({
      organization: 'Acme, "The" Company',
      type: 'business',
      status: 'do_not_contact',
      notes: 'Met at conference.\nFollow up in "Q1".',
      nextFollowUpAt: '2026-12-20',
    });
  });
});

describe('rowsToLeadInputs', () => {
  it('maps header aliases case-insensitively and keeps CSV line numbers', () => {
    const csv =
      'Company,E-Mail,Contact Person,Category,Stage,Follow up\n"Multi\nline",a@x.org,Ann,Ministry,Replied,2026-12-01\nSecond,,,,,\n';
    const mapped = rowsToLeadInputs(parseCsvRecords(csv), 'business');
    expect(mapped.rows).toEqual([
      {
        line: 2,
        lead: {
          organization: 'Multi\nline',
          email: 'a@x.org',
          contactName: 'Ann',
          type: 'ministry',
          status: 'Replied',
          nextFollowUpAt: '2026-12-01',
        },
      },
      {
        line: 4,
        lead: { organization: 'Second', email: '', contactName: '', type: 'business', nextFollowUpAt: '' },
      },
    ]);
  });

  it('uses the default type for blank or unknown types, accepts non-profit, and passes unknown statuses through', () => {
    const rows = [
      ['name', 'type', 'status'],
      ['A', '', ''],
      ['B', 'church', 'maybe'],
      ['C', 'Non-Profit', 'Do not contact'],
      ['D', 'PARTNER', 'won'],
    ];
    const mapped = rowsToLeadInputs(rows, 'partner');
    expect(mapped.rows.map((r) => r.lead)).toEqual([
      { organization: 'A', type: 'partner' },
      { organization: 'B', type: 'partner', status: 'maybe' },
      { organization: 'C', type: 'nonprofit', status: 'Do not contact' },
      { organization: 'D', type: 'partner', status: 'won' },
    ]);
    expect(mapped.rows.map((r) => r.line)).toEqual([2, 3, 4, 5]);
  });

  it('applies the default type when there is no type column and skips blank rows', () => {
    const mapped = rowsToLeadInputs(
      [
        ['organization', 'notes', 'favourite colour'],
        ['', '  ', ''],
        ['Org', 'hello', 'blue'],
      ],
      'nonprofit',
    );
    expect(mapped.rows).toEqual([{ line: 3, lead: { organization: 'Org', notes: 'hello', type: 'nonprofit' } }]);
    expect(mapped.unknownHeaders).toEqual(['favourite colour']);
  });

  it('flags a file without an organization column', () => {
    const mapped = rowsToLeadInputs([['email'], ['a@b.org']], 'business');
    expect(mapped.missingOrganization).toBe(true);
    expect(rowsToLeadInputs([], 'business')).toEqual({ rows: [], missingOrganization: true, unknownHeaders: [] });
  });
});
