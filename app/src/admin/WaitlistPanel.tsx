import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { NotAuthorizedError, SignedOutError, ValidationError } from './api';
import type { WaitlistClient } from './waitlistApi';
import {
  AGENT_STAGES,
  BUDGET_OPTIONS,
  HELP_OPTIONS,
  ORG_TYPES,
  START_OPTIONS,
  TOOLS,
  WAITLIST_LIMITS,
  WAITLIST_OUTCOMES,
  WAITLIST_OUTCOME_LABELS,
  WAITLIST_QUESTIONS,
  WAITLIST_STATUSES,
  WAITLIST_STATUS_LABELS,
  WAITLIST_TIERS,
  optionLabel,
} from './waitlistContract';
import type { WaitlistEntry, WaitlistOutcome, WaitlistStatus, WaitlistTier } from './waitlistContract';
import { entriesToCsv } from './waitlistCsv';

interface WaitlistPanelProps {
  client: WaitlistClient;
  /** Today's local date (YYYY-MM-DD), used in the export file name. */
  today: string;
  /** Receives signed-out and forbidden errors. */
  onAuthError: (err: unknown) => void;
  /** Called after an entry was copied to outreach leads. */
  onPromoted?: () => void;
}

/** Byte-order mark so spreadsheet apps read the export as UTF-8. */
const CSV_BOM = '\uFEFF';

type LoadState = 'loading' | 'ready' | 'error';

const isAuthError = (err: unknown) => err instanceof SignedOutError || err instanceof NotAuthorizedError;
const dash = (value: string) => value || '—';
const TierBadge = ({ tier }: { tier: WaitlistTier }) => <span className={`admin-tier admin-tier--${tier}`}>{tier}</span>;

interface EntryDetailProps {
  entry: WaitlistEntry;
  client: WaitlistClient;
  onUpdated: (entry: WaitlistEntry) => void;
  onClose: () => void;
  onDeleted: (entry: WaitlistEntry) => void;
  onPromoted: (() => void) | undefined;
  onAuthError: (err: unknown) => void;
}

/** Every answer, the edit form, the copy-to-leads action and the confirmed delete. Mount with `key={entry.id}`. */
const EntryDetail = ({ entry, client, onUpdated, onClose, onDeleted, onPromoted, onAuthError }: EntryDetailProps) => {
  const uid = useId();
  const fid = (field: string) => `${uid}-${field}`;
  const [status, setStatus] = useState<WaitlistStatus>(entry.status);
  const [outcome, setOutcome] = useState<WaitlistOutcome | ''>(entry.outcome);
  const [notes, setNotes] = useState(entry.notes);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);
  const statusRef = useRef<HTMLParagraphElement>(null);

  // Focus follows the confirm step: onto Cancel when it opens, back to Delete when it closes.
  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
    else if (wasConfirming.current) deleteRef.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  const fail = (err: unknown, fallback: string) => {
    if (isAuthError(err)) onAuthError(err);
    else if (err instanceof ValidationError && Object.keys(err.errors).length > 0) {
      setMessage(`Please check: ${Object.keys(err.errors).join(', ')}.`);
    } else setMessage(fallback);
  };

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMessage('');
    setBusy(true);
    try {
      const updated = await client.updateEntry(entry.id, { status, outcome, notes });
      onUpdated(updated);
      setStatus(updated.status);
      setOutcome(updated.outcome);
      setNotes(updated.notes);
      setMessage('Saved.');
    } catch (err) {
      fail(err, 'Could not save the entry. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const promote = async () => {
    setMessage('');
    setBusy(true);
    try {
      const result = await client.promoteEntry(entry.id);
      onUpdated(result.entry);
      onPromoted?.();
      setMessage(result.created ? 'Lead created' : 'Already in outreach leads');
      // The Copy button is disabled once the entry is promoted, which would drop focus to the body.
      statusRef.current?.focus();
    } catch (err) {
      fail(err, 'Could not copy the entry. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setMessage('');
    setBusy(true);
    try {
      await client.deleteWaitlistEntry(entry.id);
    } catch (err) {
      setBusy(false);
      setConfirming(false);
      fail(err, 'Could not delete the entry. Please try again.');
      return;
    }
    // Unmounts this detail, so no state is set after it.
    onDeleted(entry);
  };

  const facts: [string, string][] = [
    ['Email', entry.email],
    ['Score', String(entry.score)],
    ['Tier', entry.tier],
    ['Tags', dash(entry.tags.join(', '))],
    [WAITLIST_QUESTIONS.orgType, optionLabel(ORG_TYPES, entry.orgType)],
    [WAITLIST_QUESTIONS.agentStage, optionLabel(AGENT_STAGES, entry.agentStage)],
    [WAITLIST_QUESTIONS.tools, entry.tools.map((t) => optionLabel(TOOLS, t)).join(', ')],
    [WAITLIST_QUESTIONS.help, optionLabel(HELP_OPTIONS, entry.help)],
    [WAITLIST_QUESTIONS.goal, entry.goal],
    [WAITLIST_QUESTIONS.start, dash(optionLabel(START_OPTIONS, entry.start))],
    [WAITLIST_QUESTIONS.budget, dash(optionLabel(BUDGET_OPTIONS, entry.budget))],
    ['Ref', dash(entry.source.ref)],
    ['UTM source', dash(entry.source.utmSource)],
    ['UTM campaign', dash(entry.source.utmCampaign)],
    ['Submissions', String(entry.submissions)],
    ['Created', entry.createdAt],
    ['Updated', entry.updatedAt],
    ['Consent given', entry.consentAt],
  ];

  return (
    <section className="admin-panel admin-detail" aria-labelledby={fid('title')}>
      <div className="admin-detail__head">
        <h2 id={fid('title')} className="admin-panel__title">
          {entry.name}
        </h2>
        <button type="button" className="admin-button admin-button--quiet" onClick={onClose}>
          Close
        </button>
      </div>

      <dl className="admin-detail__facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <form aria-label="Edit entry" onSubmit={save}>
        <h3 className="admin-detail__subtitle">Follow-up</h3>
        <div className="admin-form__grid">
          <div className="admin-field">
            <label htmlFor={fid('status')}>Status</label>
            <select id={fid('status')} value={status} onChange={(e) => setStatus(e.target.value as WaitlistStatus)}>
              {WAITLIST_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {WAITLIST_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label htmlFor={fid('outcome')}>Outcome</label>
            <select id={fid('outcome')} value={outcome} onChange={(e) => setOutcome(e.target.value as WaitlistOutcome | '')}>
              <option value="">None</option>
              {WAITLIST_OUTCOMES.map((o) => (
                <option key={o} value={o}>
                  {WAITLIST_OUTCOME_LABELS[o]}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field admin-field--wide">
            <label htmlFor={fid('notes')}>Notes</label>
            <textarea
              id={fid('notes')}
              rows={4}
              maxLength={WAITLIST_LIMITS.notesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
        <div className="admin-actions">
          <button type="submit" className="admin-button admin-button--primary" disabled={busy}>
            Save
          </button>
          <button type="button" className="admin-button" onClick={promote} disabled={busy || entry.promotedLeadId !== ''}>
            {entry.promotedLeadId ? 'In outreach leads' : 'Copy to outreach leads'}
          </button>
        </div>
        <p ref={statusRef} className="admin-hint" role="status" tabIndex={-1}>
          {message}
        </p>
      </form>
      {confirming ? (
        <div className="admin-confirm" role="group" aria-labelledby={fid('confirm')}>
          <p id={fid('confirm')}>
            Delete {entry.name}? This is permanent.{entry.promotedLeadId ? ' The outreach lead copied from this entry is kept.' : ''}
          </p>
          <div className="admin-actions">
            <button type="button" className="admin-button admin-button--danger" onClick={remove} disabled={busy}>
              Confirm delete
            </button>
            <button ref={cancelRef} type="button" className="admin-button" onClick={() => setConfirming(false)} disabled={busy}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="admin-actions">
          <button
            ref={deleteRef}
            type="button"
            className="admin-button admin-button--danger"
            onClick={() => {
              setMessage('');
              setConfirming(true);
            }}
            disabled={busy}
          >
            Delete
          </button>
        </div>
      )}
    </section>
  );
};

const WaitlistPanel = ({ client, today, onAuthError, onPromoted }: WaitlistPanelProps) => {
  const uid = useId();
  const [load, setLoad] = useState<LoadState>('loading');
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [tierFilter, setTierFilter] = useState<WaitlistTier | ''>('');
  const [statusFilter, setStatusFilter] = useState<WaitlistStatus | ''>('');
  const [ministryOnly, setMinistryOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    client.listEntries().then(
      (list) => {
        if (!active) return;
        setEntries(list);
        setLoad('ready');
      },
      (err: unknown) => {
        if (!active) return;
        setLoad('error');
        if (isAuthError(err)) onAuthError(err);
      },
    );
    return () => {
      active = false;
    };
  }, [client, reloadKey, onAuthError]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries
      .filter((e) => {
        if (tierFilter && e.tier !== tierFilter) return false;
        if (statusFilter && e.status !== statusFilter) return false;
        if (ministryOnly && !e.tags.includes('ministry')) return false;
        return !q || [e.name, e.email, e.goal].some((v) => v.toLowerCase().includes(q));
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [entries, tierFilter, statusFilter, ministryOnly, search]);

  if (load === 'loading') {
    return (
      <p className="admin-message" role="status">
        Loading waitlist…
      </p>
    );
  }

  if (load === 'error') {
    return (
      <div className="admin-message" role="alert">
        <p>Could not load the waitlist. Please try again.</p>
        <button
          type="button"
          className="admin-button"
          onClick={() => {
            setLoad('loading');
            setReloadKey((k) => k + 1);
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  const exportCsv = () => {
    const blob = new Blob([CSV_BOM, entriesToCsv(filtered)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `waitlist-${today}.csv`;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const stats: [string, string, number][] = [
    ...WAITLIST_TIERS.map((t): [string, string, number] => [t, t, entries.filter((e) => e.tier === t).length]),
    ['ministry', 'ministry', entries.filter((e) => e.tags.includes('ministry')).length],
  ];
  const selected = entries.find((e) => e.id === selectedId) ?? null;

  const removeEntry = (deleted: WaitlistEntry) => {
    setEntries((list) => list.filter((e) => e.id !== deleted.id));
    setSelectedId((current) => (current === deleted.id ? null : current));
    setNotice(`Deleted ${deleted.name}.`);
    searchRef.current?.focus();
  };

  return (
    <>
      <ul role="list" className="admin-stats" aria-label="Waitlist summary">
        {stats.map(([key, label, count]) => (
          <li key={key} className="admin-stat" data-stat={`waitlist-${key}`}>
            <span className="admin-stat__value">{count}</span>
            <span className="admin-stat__label">{label}</span>
          </li>
        ))}
      </ul>

      <section className="admin-toolbar" aria-label="Filter waitlist">
        <div className="admin-field">
          <label htmlFor={`${uid}-tier`}>Tier</label>
          <select id={`${uid}-tier`} value={tierFilter} onChange={(e) => setTierFilter(e.target.value as WaitlistTier | '')}>
            <option value="">All tiers</option>
            {WAITLIST_TIERS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="admin-field">
          <label htmlFor={`${uid}-status`}>Status</label>
          <select id={`${uid}-status`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as WaitlistStatus | '')}>
            <option value="">All statuses</option>
            {WAITLIST_STATUSES.map((s) => (
              <option key={s} value={s}>
                {WAITLIST_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <label className="admin-check">
          <input type="checkbox" checked={ministryOnly} onChange={(e) => setMinistryOnly(e.target.checked)} />
          Ministry only
        </label>
        <div className="admin-field admin-field--grow">
          <label htmlFor={`${uid}-search`}>Search</label>
          <input
            ref={searchRef}
            id={`${uid}-search`}
            type="search"
            placeholder="Name, email or goal"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="admin-actions">
          <button type="button" className="admin-button" onClick={exportCsv} disabled={filtered.length === 0}>
            Export CSV
          </button>
        </div>
      </section>

      <p className="admin-count" role="status">
        Showing {filtered.length} of {entries.length} entries.{notice ? ` ${notice}` : ''}
      </p>

      <div className="admin-layout">
        {filtered.length === 0 ? (
          <p className="admin-empty">{entries.length === 0 ? 'No waitlist entries yet.' : 'No entries match.'}</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <caption className="admin-sr-only">Waitlist entries</caption>
              <thead>
                <tr>
                  {['Created', 'Name', 'Email', 'Score', 'Tier', 'Tags', 'Organization', 'Help', 'Ref', 'Status'].map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr
                    key={e.id}
                    className={e.id === selectedId ? 'admin-row admin-row--selected' : 'admin-row'}
                    onClick={() => {
                      setNotice('');
                      setSelectedId(e.id);
                    }}
                  >
                    <td>{e.createdAt.slice(0, 10)}</td>
                    <th scope="row">
                      {/* The click bubbles to the row, which selects the entry. */}
                      <button type="button" className="admin-row__open" aria-current={e.id === selectedId ? 'true' : undefined}>
                        {e.name}
                      </button>
                    </th>
                    <td>{e.email}</td>
                    <td>{e.score}</td>
                    <td>
                      <TierBadge tier={e.tier} />
                    </td>
                    <td>{dash(e.tags.join(', '))}</td>
                    <td>{optionLabel(ORG_TYPES, e.orgType)}</td>
                    <td>{optionLabel(HELP_OPTIONS, e.help)}</td>
                    <td>{dash(e.source.ref)}</td>
                    <td>{WAITLIST_STATUS_LABELS[e.status] ?? e.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="admin-side">
          {selected ? (
            <EntryDetail
              key={selected.id}
              entry={selected}
              client={client}
              onUpdated={(updated) => setEntries((list) => list.map((e) => (e.id === updated.id ? updated : e)))}
              onClose={() => setSelectedId(null)}
              onDeleted={removeEntry}
              onPromoted={onPromoted}
              onAuthError={onAuthError}
            />
          ) : null}
        </div>
      </div>
    </>
  );
};

export default WaitlistPanel;
