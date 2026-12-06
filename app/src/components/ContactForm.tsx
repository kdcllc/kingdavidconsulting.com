import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  CONTACT_ENDPOINT,
  DEFAULT_TOPIC,
  HONEYPOT_FIELD,
  LIMITS,
  STATUS,
  TOPICS,
  isTopicId,
  validateContact,
} from '../site/contactContract';
import type { ApiResponse, ContactErrors, FieldError, TopicId } from '../site/contactContract';

type FieldName = 'name' | 'email' | 'company' | 'topic' | 'message';
type Status = 'idle' | 'sending' | 'sent' | 'invalid' | 'rate_limited' | 'error';

const FOCUS_ORDER: FieldName[] = ['name', 'email', 'company', 'topic', 'message'];

const ERROR_TEXT: Record<FieldError, string> = {
  required: 'This field is required.',
  too_long: 'This is too long.',
  too_short: `Please write at least ${LIMITS.messageMin} characters.`,
  invalid: 'Please check this value.',
};

const FIELD_ERROR_TEXT: Partial<Record<FieldName, Partial<Record<FieldError, string>>>> = {
  email: { invalid: 'Please enter a valid email address.' },
  name: { too_long: `Please keep your name under ${LIMITS.nameMax} characters.` },
  company: { too_long: `Please keep this under ${LIMITS.companyMax} characters.` },
  message: { too_long: `Please keep your message under ${LIMITS.messageMax} characters.` },
};

const errorText = (field: FieldName, code: FieldError): string =>
  FIELD_ERROR_TEXT[field]?.[code] ?? ERROR_TEXT[code];

const hasKnownField = (fields: ContactErrors | undefined): fields is ContactErrors =>
  !!fields && FOCUS_ORDER.some((f) => fields[f]);

const ContactForm = () => {
  const uid = useId();
  const fid = (field: string) => `${uid}-${field}`;

  const [values, setValues] = useState<{ name: string; email: string; company: string; topic: TopicId; message: string }>({
    name: '',
    email: '',
    company: '',
    topic: DEFAULT_TOPIC,
    message: '',
  });
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<Status>('idle');
  // Prerendered HTML omits noValidate so no-JS visitors keep native required/email checks;
  // once hydrated, the custom validation takes over.
  const [hydrated, setHydrated] = useState(false);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  // Move focus to the rate-limit/error notice when it appears so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (status === 'rate_limited' || status === 'error') noticeRef.current?.focus();
  }, [status]);

  // Apply ?topic= and noValidate only after mount so the first render matches the prerendered HTML.
  useEffect(() => {
    // Intentional: hydration state and the query are only knowable after mount, so they cannot seed state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHydrated(true);
    const topic = new URLSearchParams(window.location.search).get('topic');
    if (isTopicId(topic)) setValues((v) => ({ ...v, topic }));
  }, []);

  const setField = (field: FieldName) => (event: { target: { value: string } }) => {
    const value = event.target.value;
    setValues((v) => ({ ...v, [field]: field === 'topic' ? (isTopicId(value) ? value : v.topic) : value }));
  };

  const focusFirstInvalid = (found: ContactErrors) => {
    const first = FOCUS_ORDER.find((f) => found[f]);
    if (first) document.getElementById(fid(first))?.focus();
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'sending') return;

    const result = validateContact(values);
    if (!result.ok) {
      setErrors(result.errors);
      setStatus('invalid');
      focusFirstInvalid(result.errors);
      return;
    }

    setErrors({});
    setStatus('sending');
    try {
      const response = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ ...values, [HONEYPOT_FIELD]: honeypot }),
      });
      let data: ApiResponse | null = null;
      try {
        data = (await response.json()) as ApiResponse;
      } catch {
        data = null;
      }
      if (data?.ok === true) {
        setStatus('sent');
      } else if (data && data.ok === false && data.error === 'invalid' && hasKnownField(data.fields)) {
        setErrors(data.fields);
        setStatus('invalid');
        focusFirstInvalid(data.fields);
      } else if (data && data.ok === false && data.error === 'rate_limited') {
        setStatus('rate_limited');
      } else {
        setStatus('error');
      }
    } catch {
      setStatus('error');
    }
  };

  if (status === 'sent') {
    return (
      <div className="contact-form contact-form--sent" role="status">
        <h3>{STATUS.sent.title}</h3>
        <p>{STATUS.sent.body}</p>
      </div>
    );
  }

  const sending = status === 'sending';
  const fieldProps = (field: FieldName) => ({
    id: fid(field),
    name: field,
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `${fid(field)}-error` : undefined,
  });
  const messageHintId = `${fid('message')}-hint`;
  const messageDescribedBy = errors.message ? `${messageHintId} ${fid('message')}-error` : messageHintId;
  const showCounter = values.message.length > LIMITS.messageMax * 0.8;
  const fieldError = (field: FieldName) =>
    errors[field] ? (
      <p className="contact-form__error" id={`${fid(field)}-error`}>
        {errorText(field, errors[field] as FieldError)}
      </p>
    ) : null;

  return (
    <form className="contact-form" method="post" action={CONTACT_ENDPOINT} onSubmit={onSubmit} noValidate={hydrated} aria-busy={sending}>
      <div className="contact-form__field">
        <label htmlFor={fid('name')}>Name</label>
        <input
          {...fieldProps('name')}
          type="text"
          autoComplete="name"
          required
          maxLength={LIMITS.nameMax}
          value={values.name}
          onChange={setField('name')}
        />
        {fieldError('name')}
      </div>

      <div className="contact-form__field">
        <label htmlFor={fid('email')}>Email</label>
        <input
          {...fieldProps('email')}
          type="email"
          autoComplete="email"
          required
          maxLength={LIMITS.emailMax}
          value={values.email}
          onChange={setField('email')}
        />
        {fieldError('email')}
      </div>

      <div className="contact-form__field">
        <label htmlFor={fid('company')}>Company (optional)</label>
        <input
          {...fieldProps('company')}
          type="text"
          autoComplete="organization"
          maxLength={LIMITS.companyMax}
          value={values.company}
          onChange={setField('company')}
        />
        {fieldError('company')}
      </div>

      <div className="contact-form__field">
        <label htmlFor={fid('topic')}>Topic</label>
        <select {...fieldProps('topic')} value={values.topic} onChange={setField('topic')}>
          {TOPICS.map((topic) => (
            <option key={topic.id} value={topic.id}>
              {topic.label}
            </option>
          ))}
        </select>
        {fieldError('topic')}
      </div>

      <div className="contact-form__field">
        <label htmlFor={fid('message')}>Message</label>
        <textarea
          {...fieldProps('message')}
          aria-describedby={messageDescribedBy}
          required
          minLength={LIMITS.messageMin}
          rows={6}
          maxLength={LIMITS.messageMax}
          value={values.message}
          onChange={setField('message')}
        />
        <p className="contact-form__hint" id={messageHintId}>
          At least {LIMITS.messageMin} characters.
        </p>
        {showCounter && (
          <p className="contact-form__counter" aria-live="polite">
            {values.message.length}/{LIMITS.messageMax}
          </p>
        )}
        {fieldError('message')}
      </div>

      <div className="contact-form__trap" aria-hidden="true">
        <label htmlFor={fid('trap')}>Leave this field empty</label>
        <input
          id={fid('trap')}
          name={HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={honeypot}
          onChange={(event) => setHoneypot(event.target.value)}
        />
      </div>

      {status === 'rate_limited' && (
        <p className="contact-form__notice" role="alert" tabIndex={-1} ref={noticeRef}>
          We received too many messages from your connection. Please try again later.
        </p>
      )}
      {status === 'error' && (
        <p className="contact-form__notice" role="alert" tabIndex={-1} ref={noticeRef}>
          Your message was not sent. Please try again in a few minutes.
        </p>
      )}

      <button type="submit" className="cta-button" disabled={sending}>
        {sending ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
};

export default ContactForm;
