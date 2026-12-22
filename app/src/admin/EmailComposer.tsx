import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import {
  EMAIL_ERRORS,
  EMAIL_LIMITS,
  EMAIL_TEMPLATE_IDS,
  EMAIL_TEMPLATES,
  defaultTemplateFor,
  fillTemplate,
  validateEmailDraft,
} from './outreachContract';
import type { EmailDraft, EmailPreview, EmailSentResponse, EmailTemplateId, Lead, ValidationErrors } from './outreachContract';
import { ApiError, NotAuthorizedError, RecentlyEmailedError, SignedOutError, ValidationError } from './api';
import type { OutreachClient } from './api';
import { errorText } from './adminUtils';

interface EmailComposerProps {
  lead: Lead;
  client: Pick<OutreachClient, 'previewEmail' | 'sendEmail'>;
  onSent: (result: EmailSentResponse) => void;
  onCancel: () => void;
  onError: (err: unknown) => void;
}

const SEND_ERROR_TEXT: Record<string, string> = {
  [EMAIL_ERRORS.doNotContact]: 'This lead is marked do not contact, so nothing was sent.',
  [EMAIL_ERRORS.noEmail]: 'This lead has no email address, so nothing was sent.',
  [EMAIL_ERRORS.busy]: 'The mail service is busy. Nothing was sent; please try again in a few minutes.',
  [EMAIL_ERRORS.sendFailed]: 'The mail service did not accept the email. Nothing was logged; please try again later.',
  [EMAIL_ERRORS.notConfigured]: 'Email sending is not set up on the site yet, so nothing was sent.',
};

function filled(id: EmailTemplateId, lead: Lead): { subject: string; body: string } {
  const t = EMAIL_TEMPLATES[id];
  return { subject: fillTemplate(t.subject, lead), body: fillTemplate(t.body, lead) };
}

/** Write, preview and send one proposal email to one lead. Send is only possible for the previewed text. */
const EmailComposer = ({ lead, client, onSent, onCancel, onError }: EmailComposerProps) => {
  const uid = useId();
  const fid = (field: string) => `${uid}-${field}`;
  const initialTemplate = defaultTemplateFor(lead);
  const [templateId, setTemplateId] = useState<EmailTemplateId>(initialTemplate);
  const [subject, setSubject] = useState(() => filled(initialTemplate, lead).subject);
  const [body, setBody] = useState(() => filled(initialTemplate, lead).body);
  const [proposalUrl, setProposalUrl] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [preview, setPreview] = useState<EmailPreview | null>(null);
  const [previewed, setPreviewed] = useState<EmailDraft | null>(null);
  const [recentDate, setRecentDate] = useState('');
  const [confirmRecent, setConfirmRecent] = useState(false);
  const [busy, setBusy] = useState<'preview' | 'send' | null>(null);
  const [message, setMessage] = useState('');

  const clearPreview = () => {
    setPreview(null);
    setPreviewed(null);
    setRecentDate('');
    setConfirmRecent(false);
    setMessage('');
  };

  const pickTemplate = (id: EmailTemplateId) => {
    setTemplateId(id);
    const next = filled(id, lead);
    setSubject(next.subject);
    setBody(next.body);
    setErrors({});
    clearPreview();
  };

  const showError = (err: unknown, fallback: string) => {
    if (err instanceof SignedOutError || err instanceof NotAuthorizedError) {
      onError(err);
      return;
    }
    if (err instanceof ValidationError && Object.keys(err.errors).length > 0) {
      setErrors(err.errors);
      clearPreview();
      return;
    }
    const sendErrorText = err instanceof ApiError ? SEND_ERROR_TEXT[err.message] : undefined;
    if (sendErrorText) {
      setMessage(sendErrorText);
      return;
    }
    setMessage(fallback);
    onError(err);
  };

  const runPreview = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearPreview();
    const checked = validateEmailDraft({ subject, body, proposalUrl });
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    setBusy('preview');
    try {
      const p = await client.previewEmail(lead.id, checked.value);
      setPreview(p);
      setPreviewed(checked.value);
      setRecentDate(p.recentlyEmailedOn);
    } catch (err) {
      showError(err, 'Could not build the preview. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const send = async () => {
    if (!preview || !previewed) return;
    if (recentDate && !confirmRecent) return;
    setMessage('');
    setBusy('send');
    try {
      const result = await client.sendEmail(lead.id, recentDate ? { ...previewed, confirmRecent: true } : previewed);
      onSent(result);
    } catch (err) {
      if (err instanceof RecentlyEmailedError) {
        setRecentDate(err.lastEmailedOn);
        setConfirmRecent(false);
        setMessage('');
      } else {
        showError(err, 'Could not send the email. Please try again.');
      }
    } finally {
      setBusy(null);
    }
  };

  const fieldError = (field: string) =>
    errors[field] ? (
      <p id={fid(`${field}-error`)} className="admin-field-error">
        {errorText(field, errors[field])}
      </p>
    ) : null;
  const describedBy = (field: string) => (errors[field] ? fid(`${field}-error`) : undefined);
  const canSend = preview !== null && busy === null && (!recentDate || confirmRecent);

  return (
    <section className="admin-composer" aria-labelledby={fid('title')}>
      <h3 id={fid('title')} className="admin-detail__subtitle">
        Write email to {lead.email}
      </h3>
      <form className="admin-form" noValidate onSubmit={runPreview} aria-label="Write email">
        <div className="admin-form__grid">
          <div className="admin-field">
            <label htmlFor={fid('template')}>Template</label>
            <select id={fid('template')} value={templateId} onChange={(e) => pickTemplate(e.target.value as EmailTemplateId)}>
              {EMAIL_TEMPLATE_IDS.map((id) => (
                <option key={id} value={id}>
                  {EMAIL_TEMPLATES[id].label}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field admin-field--wide">
            <label htmlFor={fid('subject')}>Subject</label>
            <input
              id={fid('subject')}
              value={subject}
              maxLength={EMAIL_LIMITS.subject}
              aria-invalid={errors.subject ? 'true' : undefined}
              aria-describedby={describedBy('subject')}
              onChange={(e) => {
                setSubject(e.target.value);
                clearPreview();
              }}
            />
            {fieldError('subject')}
          </div>
          <div className="admin-field admin-field--wide">
            <label htmlFor={fid('body')}>Message</label>
            <textarea
              id={fid('body')}
              rows={12}
              value={body}
              maxLength={EMAIL_LIMITS.body}
              aria-invalid={errors.body ? 'true' : undefined}
              aria-describedby={describedBy('body')}
              onChange={(e) => {
                setBody(e.target.value);
                clearPreview();
              }}
            />
            {fieldError('body')}
          </div>
          <div className="admin-field admin-field--wide">
            <label htmlFor={fid('proposalUrl')}>Proposal link (optional)</label>
            <input
              id={fid('proposalUrl')}
              type="url"
              value={proposalUrl}
              maxLength={EMAIL_LIMITS.proposalUrl}
              placeholder="https://"
              aria-invalid={errors.proposalUrl ? 'true' : undefined}
              aria-describedby={describedBy('proposalUrl')}
              onChange={(e) => {
                setProposalUrl(e.target.value);
                clearPreview();
              }}
            />
            {fieldError('proposalUrl')}
          </div>
        </div>
        {templateId === 'proposal' && !proposalUrl.trim() && (
          <p className="admin-hint">The proposal template points to the proposal, so add its link above.</p>
        )}
        <p className="admin-hint">
          The footer with your name, King David Consulting LLC, your postal address and an unsubscribe link is added for you.
        </p>
        <div className="admin-actions">
          <button type="submit" className="admin-button" disabled={busy !== null}>
            {busy === 'preview' ? 'Building preview…' : 'Preview'}
          </button>
          <button type="button" className="admin-button admin-button--quiet" onClick={onCancel} disabled={busy === 'send'}>
            Cancel
          </button>
        </div>
      </form>

      {preview ? (
        <div className="admin-email-preview" aria-label="Email preview">
          <dl className="admin-email-preview__meta">
            <div>
              <dt>From</dt>
              <dd>{preview.from}</dd>
            </div>
            <div>
              <dt>To</dt>
              <dd>{preview.to}</dd>
            </div>
            <div>
              <dt>Reply-to</dt>
              <dd>{preview.replyTo}</dd>
            </div>
            <div>
              <dt>Subject</dt>
              <dd>{preview.subject}</dd>
            </div>
          </dl>
          {/* An empty sandbox: no scripts, forms, popups or same-origin access for the email's HTML. */}
          <iframe className="admin-email-preview__frame" title="Email as the recipient sees it" sandbox="" srcDoc={preview.html} />
          <details>
            <summary>Plain-text version</summary>
            <pre className="admin-email-preview__text">{preview.text}</pre>
          </details>
        </div>
      ) : null}

      {preview && recentDate ? (
        <div className="admin-alert" role="alert">
          <p>You already emailed this lead on {recentDate}.</p>
          <label className="admin-check">
            <input type="checkbox" checked={confirmRecent} onChange={(e) => setConfirmRecent(e.target.checked)} /> Send anyway
          </label>
        </div>
      ) : null}

      {preview ? (
        <div className="admin-actions">
          <button type="button" className="admin-button admin-button--primary" onClick={send} disabled={!canSend}>
            {busy === 'send' ? 'Sending…' : `Send to ${preview.to}`}
          </button>
        </div>
      ) : null}
      <p role="status" className="admin-hint">
        {message}
      </p>
    </section>
  );
};

export default EmailComposer;
