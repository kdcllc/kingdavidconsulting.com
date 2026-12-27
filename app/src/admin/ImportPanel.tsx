import { useId, useState } from 'react';
import type { ChangeEvent } from 'react';
import { DEFAULT_LEAD_TYPE, IMPORT_MAX_ROWS, LEAD_TYPES, LEAD_TYPE_LABELS } from './outreachContract';
import type { LeadType } from './outreachContract';
import type { OutreachClient } from './api';
import { parseCsvRecords, rowsToLeadInputs } from './csv';
import type { CsvRecord } from './csv';
import { runImport } from './importer';
import type { ImportProgress, ImportSummary } from './importer';
import { FIELD_LABELS, errorText } from './adminUtils';

interface ImportPanelProps {
  client: OutreachClient;
  /** Called after an import finished so the page reloads the leads. */
  onImported: () => void;
  onError: (err: unknown) => void;
}

type Phase = { name: 'idle' } | { name: 'importing'; progress: ImportProgress | null } | { name: 'done'; summary: ImportSummary };

const MAX_LISTED_ERRORS = 50;

const describeErrors = (errors: Record<string, string>): string =>
  Object.entries(errors)
    .map(([field, code]) => `${FIELD_LABELS[field as keyof typeof FIELD_LABELS] ?? field}: ${errorText(field, code)}`)
    .join(' ');

const ImportPanel = ({ client, onImported, onError }: ImportPanelProps) => {
  const uid = useId();
  const fid = (field: string) => `${uid}-${field}`;
  const [fileName, setFileName] = useState('');
  const [records, setRecords] = useState<CsvRecord[] | null>(null);
  const [defaultType, setDefaultType] = useState<LeadType>(DEFAULT_LEAD_TYPE);
  const [readError, setReadError] = useState('');
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });

  const mapped = records ? rowsToLeadInputs(records, defaultType) : null;

  const chooseFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setPhase({ name: 'idle' });
    setReadError('');
    setRecords(null);
    setFileName(file ? file.name : '');
    if (!file) return;
    try {
      setRecords(parseCsvRecords(await file.text()));
    } catch {
      setReadError('Could not read that file. Save it as CSV (UTF-8) and try again.');
    }
  };

  const start = async () => {
    if (!mapped || mapped.rows.length === 0) return;
    setPhase({ name: 'importing', progress: null });
    try {
      const summary = await runImport(client, mapped.rows, (progress) => setPhase({ name: 'importing', progress }));
      setPhase({ name: 'done', summary });
      onImported();
    } catch (err) {
      setPhase({ name: 'idle' });
      onError(err);
    }
  };

  const importing = phase.name === 'importing';
  const rowCount = mapped?.rows.length ?? 0;

  return (
    <section className="admin-panel admin-import" aria-labelledby={fid('title')}>
      <h2 id={fid('title')} className="admin-panel__title">
        Import CSV
      </h2>
      <p className="admin-hint">
        The first row must name the columns (organization is required). Rows are sent {IMPORT_MAX_ROWS} at a time; a row is skipped when its
        email matches an existing lead, or, when it has no email, when its organization and website match one.
      </p>
      <div className="admin-form__grid">
        <div className="admin-field">
          <label htmlFor={fid('file')}>CSV file</label>
          <input id={fid('file')} type="file" accept=".csv,text/csv" onChange={chooseFile} disabled={importing} />
        </div>
        <div className="admin-field">
          <label htmlFor={fid('type')}>Default type</label>
          <select id={fid('type')} value={defaultType} onChange={(e) => setDefaultType(e.target.value as LeadType)} disabled={importing}>
            {LEAD_TYPES.map((t) => (
              <option key={t} value={t}>
                {LEAD_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {readError ? (
        <p className="admin-alert" role="alert">
          {readError}
        </p>
      ) : null}

      {mapped ? (
        <div className="admin-import__preview">
          <p data-testid="import-preview">
            {fileName ? `${fileName}: ` : ''}
            {rowCount === 1 ? '1 row ready to import.' : `${rowCount} rows ready to import.`}
          </p>
          {mapped.missingOrganization ? (
            <p className="admin-alert">No organization column was found, so every row would be rejected.</p>
          ) : null}
          {mapped.unknownHeaders.length > 0 ? <p className="admin-hint">Ignored columns: {mapped.unknownHeaders.join(', ')}</p> : null}
          <div className="admin-actions">
            <button type="button" className="admin-button admin-button--primary" onClick={start} disabled={importing || rowCount === 0}>
              {importing ? 'Importing…' : `Import ${rowCount} ${rowCount === 1 ? 'row' : 'rows'}`}
            </button>
          </div>
        </div>
      ) : null}

      <div role="status" className="admin-import__status">
        {phase.name === 'importing' && phase.progress
          ? `Importing batch ${phase.progress.batch} of ${phase.progress.batches}…`
          : phase.name === 'importing'
            ? 'Importing…'
            : ''}
      </div>

      {phase.name === 'done' ? (
        <div className="admin-import__result">
          <ul role="list" className="admin-import__totals">
            <li>
              Created: <strong>{phase.summary.created}</strong>
            </li>
            <li>
              Skipped as duplicates: <strong>{phase.summary.skipped}</strong>
            </li>
            <li>
              Errors: <strong>{phase.summary.errors.length}</strong>
            </li>
          </ul>
          {phase.summary.failure ? (
            <p className="admin-alert" role="alert">
              The import stopped: {phase.summary.failure.message}. Up to {phase.summary.failure.rowsNotSent} rows may not have been saved.
              Importing the same file again skips the rows that were.
            </p>
          ) : null}
          {phase.summary.errors.length > 0 ? (
            <ul className="admin-import__errors">
              {phase.summary.errors.slice(0, MAX_LISTED_ERRORS).map((e, i) => (
                <li key={`${e.line}-${i}`}>
                  Line {e.line}: {describeErrors(e.errors)}
                </li>
              ))}
              {phase.summary.errors.length > MAX_LISTED_ERRORS ? (
                <li>…and {phase.summary.errors.length - MAX_LISTED_ERRORS} more.</li>
              ) : null}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
};

export default ImportPanel;
