import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { LEAD_LIMITS, LEAD_STATUSES, LEAD_STATUS_LABELS, LEAD_TYPES, LEAD_TYPE_LABELS, validateLead } from './outreachContract';
import type { LeadInput, LeadStatus, LeadType, ValidationErrors } from './outreachContract';
import { ValidationError } from './api';
import { errorText } from './adminUtils';

interface LeadFormProps {
  mode: 'add' | 'edit';
  initial: LeadInput;
  /** Saves the lead; a ValidationError is shown next to the fields, other errors go to onError. */
  onSubmit: (input: LeadInput) => Promise<void>;
  onCancel: () => void;
  onError: (err: unknown) => void;
}

type TextField = Exclude<keyof LeadInput, 'type' | 'status'>;

const LeadForm = ({ mode, initial, onSubmit, onCancel, onError }: LeadFormProps) => {
  const uid = useId();
  const fid = (field: string) => `${uid}-${field}`;
  const [values, setValues] = useState<LeadInput>(initial);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const set = <K extends keyof LeadInput>(key: K, value: LeadInput[K]) => setValues((v) => ({ ...v, [key]: value }));

  const describedBy = (field: string) => (errors[field] ? fid(`${field}-error`) : undefined);
  const fieldError = (field: string) =>
    errors[field] ? (
      <p id={fid(`${field}-error`)} className="admin-field-error">
        {errorText(field, errors[field])}
      </p>
    ) : null;

  const text = (field: TextField, label: string, opts: { type?: string; required?: boolean; maxLength?: number } = {}) => (
    <div className="admin-field">
      <label htmlFor={fid(field)}>
        {label}
        {opts.required ? ' (required)' : ''}
      </label>
      <input
        id={fid(field)}
        name={field}
        type={opts.type ?? 'text'}
        value={values[field]}
        maxLength={opts.maxLength}
        aria-invalid={errors[field] ? 'true' : undefined}
        aria-describedby={describedBy(field)}
        onChange={(e) => set(field, e.target.value)}
      />
      {fieldError(field)}
    </div>
  );

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError('');
    const checked = validateLead(values);
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await onSubmit(checked.value);
    } catch (err) {
      if (err instanceof ValidationError && Object.keys(err.errors).length > 0) {
        setErrors(err.errors);
      } else {
        setFormError('Could not save the lead. Please try again.');
        onError(err);
      }
    } finally {
      setSaving(false);
    }
  };

  const title = mode === 'add' ? 'Add lead' : 'Edit lead';
  return (
    <form className="admin-form admin-panel" noValidate onSubmit={submit} aria-labelledby={fid('title')}>
      <h2 id={fid('title')} className="admin-panel__title">
        {title}
      </h2>
      {formError ? (
        <p className="admin-alert" role="alert">
          {formError}
        </p>
      ) : null}
      {errors.form ? (
        <p className="admin-alert" role="alert">
          {errorText('form', errors.form)}
        </p>
      ) : null}
      <div className="admin-form__grid">
        {text('organization', 'Organization', { required: true, maxLength: LEAD_LIMITS.organization })}
        <div className="admin-field">
          <label htmlFor={fid('type')}>Type</label>
          <select
            id={fid('type')}
            name="type"
            value={values.type}
            aria-invalid={errors.type ? 'true' : undefined}
            aria-describedby={describedBy('type')}
            onChange={(e) => set('type', e.target.value as LeadType)}
          >
            {LEAD_TYPES.map((t) => (
              <option key={t} value={t}>
                {LEAD_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
          {fieldError('type')}
        </div>
        {text('contactName', 'Contact name', { maxLength: LEAD_LIMITS.contactName })}
        {text('email', 'Email', { type: 'email', maxLength: LEAD_LIMITS.email })}
        {text('website', 'Website', { maxLength: LEAD_LIMITS.website })}
        {text('country', 'Country', { maxLength: LEAD_LIMITS.country })}
        <div className="admin-field">
          <label htmlFor={fid('status')}>Status</label>
          <select
            id={fid('status')}
            name="status"
            value={values.status}
            aria-invalid={errors.status ? 'true' : undefined}
            aria-describedby={describedBy('status')}
            onChange={(e) => set('status', e.target.value as LeadStatus)}
          >
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {LEAD_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          {fieldError('status')}
        </div>
        {text('lastContactedAt', 'Last contacted', { type: 'date' })}
        {text('nextFollowUpAt', 'Next follow-up', { type: 'date' })}
        {text('source', 'Source', { maxLength: LEAD_LIMITS.source })}
        <div className="admin-field admin-field--wide">
          <label htmlFor={fid('notes')}>Notes</label>
          <textarea
            id={fid('notes')}
            name="notes"
            rows={4}
            value={values.notes}
            maxLength={LEAD_LIMITS.notes}
            aria-invalid={errors.notes ? 'true' : undefined}
            aria-describedby={describedBy('notes')}
            onChange={(e) => set('notes', e.target.value)}
          />
          {fieldError('notes')}
        </div>
      </div>
      <div className="admin-actions">
        <button type="submit" className="admin-button admin-button--primary" disabled={saving}>
          {saving ? 'Saving…' : mode === 'add' ? 'Add lead' : 'Save changes'}
        </button>
        <button type="button" className="admin-button" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
};

export default LeadForm;
