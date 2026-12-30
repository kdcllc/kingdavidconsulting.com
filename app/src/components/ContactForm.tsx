import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { flushSync } from 'react-dom';
import {
  CHALLENGE_ANSWER_FIELD,
  CHALLENGE_ENDPOINT,
  CHALLENGE_LIMITS,
  CHALLENGE_TOKEN_FIELD,
  CONTACT_ENDPOINT,
  DEFAULT_TOPIC,
  HONEYPOT_FIELD,
  LIMITS,
  STATUS,
  TOPICS,
  isChallengeResponse,
  isTopicId,
  parseChallengeAnswer,
  validateContact,
} from '../site/contactContract';
import type { ApiResponse, ContactErrors, FieldError, TopicId } from '../site/contactContract';
import { attributionFrom, readAttribution, sessionStore } from '../utils/attribution';
import { LimitAnnouncer } from './LimitAnnouncer';

type FieldName = 'name' | 'email' | 'company' | 'topic' | 'message' | 'challenge';
type ChallengeState = { state: 'loading' } | { state: 'ready'; question: string; token: string } | { state: 'unavailable' };
type Status = 'idle' | 'sending' | 'sent' | 'invalid' | 'rate_limited' | 'error';

const FOCUS_ORDER: FieldName[] = ['name', 'email', 'company', 'topic', 'message', 'challenge'];

const ERROR_TEXT: Record<FieldError, string> = {
  required: 'This field is required.',
  too_long: 'This is too long.',
  too_short: `Please write at least ${LIMITS.messageMin} characters.`,
  invalid: 'Please check this value.',
  expired: 'This has expired. Please try again.',
};

const FIELD_ERROR_TEXT: Partial<Record<FieldName, Partial<Record<FieldError, string>>>> = {
  email: { invalid: 'Please enter a valid email address.' },
  name: { too_long: `Please keep your name under ${LIMITS.nameMax} characters.` },
  company: { too_long: `Please keep this under ${LIMITS.companyMax} characters.` },
  message: { too_long: `Please keep your message under ${LIMITS.messageMax} characters.` },
  challenge: {
    required: 'Please answer the quick check with a number.',
    invalid: 'That answer was not right. Please answer the new question.',
    expired: 'That check expired. Please answer the new question.',
  },
};

const errorText = (field: FieldName, code: FieldError): string => FIELD_ERROR_TEXT[field]?.[code] ?? ERROR_TEXT[code];

const hasKnownField = (fields: ContactErrors | undefined): fields is ContactErrors => !!fields && FOCUS_ORDER.some((f) => fields[f]);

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
  // Without JS the prerendered submit stays disabled (there is no quick check to answer), so nothing can be sent.
  // noValidate is added after hydration, when the custom validation takes over.
  const [hydrated, setHydrated] = useState(false);
  const [challenge, setChallenge] = useState<ChallengeState>({ state: 'loading' });
  const [answer, setAnswer] = useState('');
  // True once a reply has asked for a new quick-check question.
  const [newQuestion, setNewQuestion] = useState(false);
  const answerRef = useRef<HTMLInputElement>(null);
  const challengeSeq = useRef(0);
  const arrivedAt = useRef(0);
  const focusAnswerWhenReady = useRef(false);
  const waitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmounted = useRef(false);

  // Fetch a challenge. A response arriving after unmount or after a newer fetch started is ignored.
  const loadChallenge = useCallback(async (showLoading: boolean) => {
    const seq = ++challengeSeq.current;
    if (showLoading) setChallenge({ state: 'loading' });
    let next: ChallengeState = { state: 'unavailable' };
    try {
      const response = await fetch(CHALLENGE_ENDPOINT, { headers: { accept: 'application/json' }, cache: 'no-store' });
      if (response.ok) {
        const data: unknown = await response.json();
        if (isChallengeResponse(data)) next = { state: 'ready', question: data.question, token: data.token };
      }
    } catch {
      next = { state: 'unavailable' };
    }
    if (unmounted.current || seq !== challengeSeq.current) return;
    if (next.state === 'ready') arrivedAt.current = Date.now();
    setChallenge(next);
  }, []);

  const noticeRef = useRef<HTMLParagraphElement>(null);
  const loadErrorRef = useRef<HTMLParagraphElement>(null);

  // Move focus to the rate-limit/error notice when it appears so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (status === 'rate_limited' || status === 'error') noticeRef.current?.focus();
  }, [status]);

  // A failed reload after a reply replaces the other notices, so focus moves to the load error.
  useEffect(() => {
    if (newQuestion && challenge.state === 'unavailable') loadErrorRef.current?.focus();
  }, [newQuestion, challenge]);

  // Apply ?topic= and noValidate only after mount so the first render matches the prerendered HTML.
  useEffect(() => {
    // Intentional: hydration state and the query are only knowable after mount, so they cannot seed state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHydrated(true);
    const topic = new URLSearchParams(window.location.search).get('topic');
    if (isTopicId(topic)) setValues((v) => ({ ...v, topic }));
    unmounted.current = false;
    void loadChallenge(false);
    return () => {
      unmounted.current = true;
      if (waitTimer.current) clearTimeout(waitTimer.current);
    };
  }, [loadChallenge]);

  useEffect(() => {
    if (challenge.state === 'ready' && focusAnswerWhenReady.current) {
      focusAnswerWhenReady.current = false;
      answerRef.current?.focus();
    }
  }, [challenge]);

  // The token may have been consumed: drop the answer and fetch a fresh challenge.
  const resetChallenge = (focusAnswer = false) => {
    setAnswer('');
    focusAnswerWhenReady.current = focusAnswer;
    void loadChallenge(true);
  };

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
    if (status === 'sending' || challenge.state !== 'ready') return;

    const result = validateContact(values);
    const found: ContactErrors = result.ok ? {} : { ...result.errors };
    if (parseChallengeAnswer(answer) === null) found.challenge = 'required';
    setNewQuestion(false);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setStatus('invalid');
      focusFirstInvalid(found);
      return;
    }

    setErrors({});
    setStatus('sending');
    const token = challenge.token;
    const wait = arrivedAt.current + CHALLENGE_LIMITS.minAgeMs + 250 - Date.now();
    if (wait > 0) {
      // The API rejects answers that arrive too soon after the challenge was issued; wait it out.
      await new Promise<void>((resolve) => {
        waitTimer.current = setTimeout(resolve, wait);
      });
      waitTimer.current = null;
      if (unmounted.current) return;
    }
    try {
      // Read at submit time, so the prerendered markup is unaffected. JSON.stringify omits an undefined value.
      const attribution = readAttribution(sessionStore()) ?? attributionFrom(window.location, document.referrer);
      const response = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          ...values,
          attribution,
          [HONEYPOT_FIELD]: honeypot,
          [CHALLENGE_TOKEN_FIELD]: token,
          [CHALLENGE_ANSWER_FIELD]: answer.trim(),
        }),
      });
      let data: ApiResponse | null = null;
      try {
        data = (await response.json()) as ApiResponse;
      } catch {
        data = null;
      }
      if (unmounted.current) return;
      // HTTP 429 is authoritative whatever the body says; the body check covers other statuses.
      if (response.status === 429 || (data?.ok === false && data.error === 'rate_limited')) {
        setStatus('rate_limited');
        setNewQuestion(true);
        resetChallenge();
      } else if (data?.ok === true) {
        setStatus('sent');
      } else if (data && data.ok === false && data.error === 'invalid' && hasKnownField(data.fields)) {
        const { fields } = data;
        // Flush so disabled controls are enabled again before one of them is focused.
        flushSync(() => {
          setErrors(fields);
          setStatus('invalid');
        });
        if (fields.challenge) {
          setNewQuestion(true);
          resetChallenge(true);
        } else focusFirstInvalid(fields);
      } else {
        setStatus('error');
        setNewQuestion(true);
        resetChallenge();
      }
    } catch {
      if (unmounted.current) return;
      setStatus('error');
      setNewQuestion(true);
      resetChallenge();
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
  const ready = challenge.state === 'ready';
  // The "new question" messages are wrong when that question failed to load: only the load error shows then.
  const questionMissing = newQuestion && challenge.state === 'unavailable';
  const challengeError = questionMissing ? undefined : errors.challenge;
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
          readOnly={sending}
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
          readOnly={sending}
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
          readOnly={sending}
        />
        {fieldError('company')}
      </div>

      <div className="contact-form__field">
        <label htmlFor={fid('topic')}>Topic</label>
        <select {...fieldProps('topic')} value={values.topic} onChange={setField('topic')} disabled={sending}>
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
          readOnly={sending}
        />
        <p className="contact-form__hint" id={messageHintId}>
          At least {LIMITS.messageMin} characters.
        </p>
        {showCounter && (
          <p className="contact-form__counter">
            {values.message.length}/{LIMITS.messageMax}
          </p>
        )}
        <LimitAnnouncer length={values.message.length} max={LIMITS.messageMax} />
        {fieldError('message')}
      </div>

      <div className="contact-form__field">
        <label htmlFor={fid('challenge')}>
          {challenge.state === 'ready'
            ? `Quick check: ${challenge.question}`
            : challenge.state === 'loading'
              ? 'Quick check (loading…)'
              : 'Quick check'}
        </label>
        <input
          {...fieldProps('challenge')}
          aria-invalid={challengeError ? true : undefined}
          aria-describedby={challengeError ? `${fid('challenge')}-error` : undefined}
          ref={answerRef}
          name={CHALLENGE_ANSWER_FIELD}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          required
          readOnly={!ready || sending}
          maxLength={CHALLENGE_LIMITS.answerMaxLength}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
        />
        {challengeError && fieldError('challenge')}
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

      {challenge.state === 'unavailable' && (
        <p className="contact-form__notice" role="alert" tabIndex={-1} ref={loadErrorRef}>
          We could not load the quick check.{' '}
          <button type="button" onClick={() => void loadChallenge(true)}>
            Try again
          </button>
        </p>
      )}
      {status === 'rate_limited' && !questionMissing && (
        <p className="contact-form__notice" role="alert" tabIndex={-1} ref={noticeRef}>
          We received too many messages from your connection. Please try again later.
        </p>
      )}
      {status === 'error' && !questionMissing && (
        <p className="contact-form__notice" role="alert" tabIndex={-1} ref={noticeRef}>
          Your message was not sent. Please try again in a few minutes.
        </p>
      )}

      <noscript>
        <p className="contact-form__notice">Please enable JavaScript to send this form.</p>
      </noscript>

      <button type="submit" className="cta-button" disabled={sending || !ready}>
        {sending ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
};

export default ContactForm;
