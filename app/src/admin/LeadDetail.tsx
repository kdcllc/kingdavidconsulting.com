import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { ACTIVITY_KINDS, ACTIVITY_LIMITS, LEAD_STATUS_LABELS, LEAD_TYPE_LABELS, isFollowUpDue, validateActivity } from './outreachContract';
import type { Activity, ActivityKind, EmailSentResponse, Lead, ValidationErrors } from './outreachContract';
import { ValidationError } from './api';
import type { OutreachClient } from './api';
import { errorText, mailtoHref } from './adminUtils';
import EmailComposer from './EmailComposer';

interface LeadDetailProps {
  lead: Lead;
  client: OutreachClient;
  today: string;
  onEdit: () => void;
  onClose: () => void;
  onDeleted: (id: string) => void;
  onLeadUpdated: (lead: Lead) => void;
  onError: (err: unknown) => void;
}

const KIND_LABELS: Record<ActivityKind, string> = {
  email: 'Email',
  call: 'Call',
  meeting: 'Meeting',
  note: 'Note',
};

type LogState = { state: 'loading' } | { state: 'ready'; activities: Activity[] } | { state: 'error' };

/** Lead details, the outreach log and the add-activity form. Mount with `key={lead.id}`. */
const LeadDetail = ({ lead, client, today, onEdit, onClose, onDeleted, onLeadUpdated, onError }: LeadDetailProps) => {
  const uid = useId();
  const fid = (field: string) => `${uid}-${field}`;
  const [log, setLog] = useState<LogState>({ state: 'loading' });
  const [kind, setKind] = useState<ActivityKind>('email');
  const [date, setDate] = useState(today);
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [composing, setComposing] = useState(false);

  const leadId = lead.id;
  useEffect(() => {
    let active = true;
    client.listActivities(leadId).then(
      (activities) => {
        if (active) setLog({ state: 'ready', activities });
      },
      (err: unknown) => {
        if (!active) return;
        setLog({ state: 'error' });
        onError(err);
      },
    );
    return () => {
      active = false;
    };
  }, [client, leadId, onError]);

  const addActivity = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMessage('');
    const checked = validateActivity({ kind, date, summary });
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const result = await client.addActivity(lead.id, checked.value);
      setLog((prev) => ({
        state: 'ready',
        activities: [result.activity, ...(prev.state === 'ready' ? prev.activities : [])],
      }));
      onLeadUpdated(result.lead);
      setSummary('');
      setMessage('Entry added.');
    } catch (err) {
      if (err instanceof ValidationError && Object.keys(err.errors).length > 0) setErrors(err.errors);
      else {
        setMessage('Could not add the entry. Please try again.');
        onError(err);
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete ${lead.organization} and its outreach log? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await client.deleteLead(lead.id);
      onDeleted(lead.id);
    } catch (err) {
      setDeleting(false);
      setMessage('Could not delete the lead. Please try again.');
      onError(err);
    }
  };

  const emailSent = (result: EmailSentResponse) => {
    setLog((prev) => ({
      state: 'ready',
      activities: [result.activity, ...(prev.state === 'ready' ? prev.activities : [])],
    }));
    onLeadUpdated(result.lead);
    setComposing(false);
    setMessage('Email sent.');
  };

  const href = mailtoHref(lead);
  const due = isFollowUpDue(lead, today);
  const dash = (v: string) => v || '—';

  return (
    <section className="admin-panel admin-detail" aria-labelledby={fid('title')}>
      <div className="admin-detail__head">
        <h2 id={fid('title')} className="admin-panel__title">
          {lead.organization}
        </h2>
        <button type="button" className="admin-button admin-button--quiet" onClick={onClose}>
          Close
        </button>
      </div>

      <dl className="admin-detail__facts">
        <div>
          <dt>Type</dt>
          <dd>{LEAD_TYPE_LABELS[lead.type] ?? lead.type}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{LEAD_STATUS_LABELS[lead.status] ?? lead.status}</dd>
        </div>
        <div>
          <dt>Contact</dt>
          <dd>{dash(lead.contactName)}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{dash(lead.email)}</dd>
        </div>
        <div>
          <dt>Website</dt>
          <dd>
            {/^https?:\/\//i.test(lead.website) ? (
              <a href={lead.website} target="_blank" rel="noopener noreferrer">
                {lead.website}
              </a>
            ) : (
              dash(lead.website)
            )}
          </dd>
        </div>
        <div>
          <dt>Country</dt>
          <dd>{dash(lead.country)}</dd>
        </div>
        <div>
          <dt>Last contacted</dt>
          <dd>{dash(lead.lastContactedAt)}</dd>
        </div>
        <div>
          <dt>Next follow-up</dt>
          <dd>
            {dash(lead.nextFollowUpAt)}
            {due ? <span className="admin-due-badge"> Due</span> : null}
          </dd>
        </div>
        <div>
          <dt>Source</dt>
          <dd>{dash(lead.source)}</dd>
        </div>
        {lead.notes ? (
          <div className="admin-detail__notes">
            <dt>Notes</dt>
            <dd>{lead.notes}</dd>
          </div>
        ) : null}
      </dl>

      <div className="admin-actions">
        {href ? (
          <>
            <button
              type="button"
              className="admin-button admin-button--primary"
              onClick={() => {
                setMessage('');
                setComposing(true);
              }}
              disabled={composing}
            >
              Write email
            </button>
            <a className="admin-button" href={href}>
              Email
            </a>
          </>
        ) : (
          <span className="admin-hint">
            {lead.status === 'do_not_contact' ? 'Email is off: this lead is marked do not contact.' : 'No email address on file.'}
          </span>
        )}
        <button type="button" className="admin-button" onClick={onEdit}>
          Edit
        </button>
        <button type="button" className="admin-button admin-button--danger" onClick={remove} disabled={deleting}>
          {deleting ? 'Deleting…' : 'Delete'}
        </button>
      </div>
      {href ? (
        <p className="admin-hint">
          Write email sends from the site after you preview it, and logs it for you. Email opens a draft in your own mail app, so log that
          one below after you send it.
        </p>
      ) : null}
      {href && composing ? (
        <EmailComposer lead={lead} client={client} onSent={emailSent} onCancel={() => setComposing(false)} onError={onError} />
      ) : null}

      <h3 className="admin-detail__subtitle">Outreach log</h3>
      {log.state === 'loading' ? <p role="status">Loading the outreach log…</p> : null}
      {log.state === 'error' ? <p className="admin-alert">Could not load the outreach log.</p> : null}
      {log.state === 'ready' && log.activities.length === 0 ? <p className="admin-empty">No entries yet.</p> : null}
      {log.state === 'ready' && log.activities.length > 0 ? (
        <ol role="list" className="admin-log">
          {log.activities.map((a) => (
            <li key={a.id} className="admin-log__item">
              <span className="admin-log__date">{a.date}</span> <span className="admin-log__kind">{KIND_LABELS[a.kind] ?? a.kind}</span>
              {a.summary ? <p className="admin-log__summary">{a.summary}</p> : null}
            </li>
          ))}
        </ol>
      ) : null}

      <form className="admin-form admin-activity-form" noValidate onSubmit={addActivity} aria-label="Add outreach entry">
        <div className="admin-form__grid">
          <div className="admin-field">
            <label htmlFor={fid('kind')}>Kind</label>
            <select
              id={fid('kind')}
              value={kind}
              aria-invalid={errors.kind ? 'true' : undefined}
              aria-describedby={errors.kind ? fid('kind-error') : undefined}
              onChange={(e) => setKind(e.target.value as ActivityKind)}
            >
              {ACTIVITY_KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABELS[k]}
                </option>
              ))}
            </select>
            {errors.kind ? (
              <p id={fid('kind-error')} className="admin-field-error">
                {errorText('kind', errors.kind)}
              </p>
            ) : null}
          </div>
          <div className="admin-field">
            <label htmlFor={fid('date')}>Date</label>
            <input
              id={fid('date')}
              type="date"
              value={date}
              aria-invalid={errors.date ? 'true' : undefined}
              aria-describedby={errors.date ? fid('date-error') : undefined}
              onChange={(e) => setDate(e.target.value)}
            />
            {errors.date ? (
              <p id={fid('date-error')} className="admin-field-error">
                {errorText('date', errors.date)}
              </p>
            ) : null}
          </div>
          <div className="admin-field admin-field--wide">
            <label htmlFor={fid('summary')}>Summary</label>
            <textarea
              id={fid('summary')}
              rows={3}
              value={summary}
              maxLength={ACTIVITY_LIMITS.summary}
              aria-invalid={errors.summary ? 'true' : undefined}
              aria-describedby={errors.summary ? fid('summary-error') : undefined}
              onChange={(e) => setSummary(e.target.value)}
            />
            {errors.summary ? (
              <p id={fid('summary-error')} className="admin-field-error">
                {errorText('summary', errors.summary)}
              </p>
            ) : null}
          </div>
        </div>
        <div className="admin-actions">
          <button type="submit" className="admin-button admin-button--primary" disabled={saving}>
            {saving ? 'Adding…' : 'Add entry'}
          </button>
        </div>
        <p role="status" className="admin-hint">
          {message}
        </p>
      </form>
    </section>
  );
};

export default LeadDetail;
