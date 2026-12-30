import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import { AGENT_KIT_FORM_INTRO, AGENT_KIT_THANK_YOU } from '../content/agentKit';
import { CHALLENGE_ENDPOINT, CHALLENGE_LIMITS, isChallengeResponse, parseChallengeAnswer } from '../site/contactContract';
import {
  AGENT_STAGES,
  BUDGET_OPTIONS,
  CHALLENGE_ANSWER_FIELD,
  CHALLENGE_TOKEN_FIELD,
  CONSENT_TEXT,
  HELP_OPTIONS,
  HONEYPOT_FIELD,
  ORG_TYPES,
  START_OPTIONS,
  TOOLS,
  WAITLIST_ENDPOINT,
  WAITLIST_LIMITS,
  WAITLIST_QUESTIONS,
  validateWaitlist,
} from '../site/waitlistContract';
import type { FieldError, ToolId, WaitlistApiResponse, WaitlistErrors } from '../site/waitlistContract';
import { queryParams } from '../utils/attribution';
import { LimitAnnouncer } from './LimitAnnouncer';
import './WaitlistForm.css';

type FieldName = Exclude<keyof WaitlistErrors, 'form'>;
type ChallengeState = { state: 'loading' } | { state: 'ready'; question: string; token: string } | { state: 'unavailable' };
type Status = 'idle' | 'sending' | 'sent' | 'invalid' | 'rate_limited' | 'error';

const FOCUS_ORDER: FieldName[] = [
  'name',
  'email',
  'orgType',
  'agentStage',
  'tools',
  'help',
  'goal',
  'start',
  'budget',
  'consent',
  'challenge',
];

const ERROR_TEXT: Record<FieldError, string> = {
  required: 'This field is required.',
  too_long: 'This is too long.',
  too_short: 'This is too short.',
  invalid: 'Please check this value.',
  expired: 'This has expired. Please try again.',
};

const FIELD_ERROR_TEXT: Partial<Record<FieldName, Partial<Record<FieldError, string>>>> = {
  email: { invalid: 'Please enter a valid email address.' },
  name: { too_long: `Please keep your name under ${WAITLIST_LIMITS.nameMax} characters.` },
  goal: { too_long: `Please keep this under ${WAITLIST_LIMITS.goalMax} characters.` },
  consent: { required: 'Please tick the box so we can contact you.' },
};

const NEW_QUESTION_TEXT = 'Please answer the new question.';

const hasKnownField = (fields: WaitlistErrors | undefined): fields is WaitlistErrors => !!fields && FOCUS_ORDER.some((f) => fields[f]);

const emptyValues = {
  name: '',
  email: '',
  orgType: '',
  agentStage: '',
  tools: [] as ToolId[],
  help: '',
  goal: '',
  start: '',
  budget: '',
  consent: false,
};

type ChoiceField = 'orgType' | 'agentStage' | 'help' | 'start' | 'budget';

const WaitlistForm = () => {
  const uid = useId();
  const fid = (field: string) => `${uid}-${field}`;

  const [values, setValues] = useState(emptyValues);
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<WaitlistErrors>({});
  // True when the server's reply made us fetch a new question (wrong answer, rate limit or server error).
  const [newQuestion, setNewQuestion] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  // As in ContactForm: the prerendered HTML omits noValidate; custom validation takes over after hydration.
  const [hydrated, setHydrated] = useState(false);
  const [challenge, setChallenge] = useState<ChallengeState>({ state: 'loading' });
  const [answer, setAnswer] = useState('');
  const answerRef = useRef<HTMLInputElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);
  const loadErrorRef = useRef<HTMLParagraphElement>(null);
  const source = useRef({ ref: '', utmSource: '', utmCampaign: '' });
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

  // The query is only read after mount so the first render matches the prerendered HTML.
  useEffect(() => {
    const params = queryParams(window.location.search);
    source.current = {
      ref: params.get('ref') ?? '',
      utmSource: params.get('utm_source') ?? '',
      utmCampaign: params.get('utm_campaign') ?? '',
    };
    // Intentional: hydration state is only knowable after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHydrated(true);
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

  useEffect(() => {
    if (status === 'sent') sentRef.current?.focus();
    if (status === 'rate_limited' || status === 'error') noticeRef.current?.focus();
  }, [status]);

  // A failed reload after a reply replaces the other notices, so focus moves to the load error.
  useEffect(() => {
    if (newQuestion && challenge.state === 'unavailable') loadErrorRef.current?.focus();
  }, [newQuestion, challenge]);

  // The token may have been consumed: drop the answer and fetch a fresh challenge.
  const resetChallenge = (focusAnswer = false) => {
    setAnswer('');
    focusAnswerWhenReady.current = focusAnswer;
    void loadChallenge(true);
  };

  const setText = (field: 'name' | 'email' | 'goal' | ChoiceField) => (event: { target: { value: string } }) => {
    const value = event.target.value;
    setValues((v) => ({ ...v, [field]: value }));
  };

  const toggleTool = (tool: ToolId) => (event: { target: { checked: boolean } }) => {
    const checked = event.target.checked;
    setValues((v) => ({ ...v, tools: checked ? [...v.tools, tool] : v.tools.filter((t) => t !== tool) }));
  };

  const focusFirstInvalid = (found: WaitlistErrors) => {
    const first = FOCUS_ORDER.find((f) => found[f]);
    if (first) document.getElementById(fid(first))?.focus();
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'sending' || challenge.state !== 'ready') return;

    const result = validateWaitlist({ ...values, ...source.current });
    const found: WaitlistErrors = result.ok ? {} : { ...result.errors };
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
      const response = await fetch(WAITLIST_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ...values,
          ...source.current,
          [HONEYPOT_FIELD]: honeypot,
          [CHALLENGE_TOKEN_FIELD]: token,
          [CHALLENGE_ANSWER_FIELD]: answer.trim(),
        }),
      });
      let data: WaitlistApiResponse | null = null;
      try {
        data = (await response.json()) as WaitlistApiResponse;
      } catch {
        data = null;
      }
      if (unmounted.current) return;
      if (response.ok && data?.ok === true) {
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
      } else if (response.status === 429 || (data?.ok === false && data.error === 'rate_limited')) {
        setStatus('rate_limited');
        setNewQuestion(true);
        resetChallenge();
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
    const { title, body, meanwhile } = AGENT_KIT_THANK_YOU;
    return (
      <div className="contact-form contact-form--sent waitlist-form__sent" role="status" tabIndex={-1} ref={sentRef}>
        <h3>{title}</h3>
        <p>{body}</p>
        <p>
          {meanwhile.lead}{' '}
          <a href={meanwhile.href} target="_blank" rel="noopener noreferrer">
            {meanwhile.linkText}
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
          .
        </p>
      </div>
    );
  }

  const sending = status === 'sending';
  // The "new question" messages are wrong when that question failed to load: only the load error shows then.
  const questionMissing = newQuestion && challenge.state === 'unavailable';
  const challengeError = questionMissing ? undefined : errors.challenge;
  const showInvalidNotice = status === 'invalid' && !(questionMissing && Object.keys(errors).every((field) => field === 'challenge'));
  const ready = challenge.state === 'ready';
  const errorId = (field: FieldName) => `${fid(field)}-error`;
  const invalidProps = (field: FieldName) => ({
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? errorId(field) : undefined,
  });
  const fieldProps = (field: FieldName) => ({ id: fid(field), name: field, ...invalidProps(field) });
  const fieldError = (field: FieldName) => {
    const code = errors[field];
    if (!code) return null;
    const text = field === 'challenge' ? challengeErrorText : (FIELD_ERROR_TEXT[field]?.[code] ?? ERROR_TEXT[code]);
    return (
      <p className="contact-form__error" id={errorId(field)}>
        {text}
      </p>
    );
  };
  const challengeErrorText = newQuestion ? NEW_QUESTION_TEXT : 'Please answer the quick check with a number.';

  const radioGroup = (field: ChoiceField, options: readonly { id: string; label: string }[], optional = false) => (
    <fieldset className="waitlist-form__group" aria-describedby={errors[field] ? errorId(field) : undefined}>
      <legend>
        {WAITLIST_QUESTIONS[field]}
        {optional && ' (optional)'}
      </legend>
      {options.map((option, index) => (
        <label key={option.id} className="waitlist-form__option">
          <input
            type="radio"
            {...fieldProps(field)}
            id={index === 0 ? fid(field) : `${fid(field)}-${option.id}`}
            value={option.id}
            required={!optional}
            disabled={sending}
            checked={values[field] === option.id}
            onChange={setText(field)}
          />
          {option.label}
        </label>
      ))}
      {fieldError(field)}
    </fieldset>
  );

  // After a rate limit or server error the answer is cleared without a field error: say why.
  const challengeHintId = newQuestion && !questionMissing && !errors.challenge ? `${fid('challenge')}-hint` : undefined;
  const goalCounterId = `${fid('goal')}-counter`;

  return (
    <form
      className="contact-form waitlist-form"
      method="post"
      action={WAITLIST_ENDPOINT}
      aria-label={AGENT_KIT_FORM_INTRO.heading}
      onSubmit={onSubmit}
      noValidate={hydrated}
      aria-busy={sending}
    >
      <div className="contact-form__field">
        <label htmlFor={fid('name')}>Name</label>
        <input
          {...fieldProps('name')}
          type="text"
          autoComplete="name"
          required
          maxLength={WAITLIST_LIMITS.nameMax}
          value={values.name}
          onChange={setText('name')}
          readOnly={sending}
        />
        {fieldError('name')}
      </div>

      <div className="contact-form__field">
        <label htmlFor={fid('email')}>Work email</label>
        <input
          {...fieldProps('email')}
          type="email"
          autoComplete="email"
          required
          maxLength={WAITLIST_LIMITS.emailMax}
          value={values.email}
          onChange={setText('email')}
          readOnly={sending}
        />
        {fieldError('email')}
      </div>

      {radioGroup('orgType', ORG_TYPES)}
      {radioGroup('agentStage', AGENT_STAGES)}

      <fieldset className="waitlist-form__group" aria-describedby={errors.tools ? errorId('tools') : undefined}>
        <legend>{WAITLIST_QUESTIONS.tools}</legend>
        {TOOLS.map((tool, index) => (
          <label key={tool.id} className="waitlist-form__option">
            <input
              type="checkbox"
              {...fieldProps('tools')}
              id={index === 0 ? fid('tools') : `${fid('tools')}-${tool.id}`}
              value={tool.id}
              checked={values.tools.includes(tool.id)}
              onChange={toggleTool(tool.id)}
              disabled={sending}
            />
            {tool.label}
          </label>
        ))}
        {fieldError('tools')}
      </fieldset>

      {radioGroup('help', HELP_OPTIONS)}

      <div className="contact-form__field">
        <label htmlFor={fid('goal')}>{WAITLIST_QUESTIONS.goal}</label>
        <textarea
          {...fieldProps('goal')}
          aria-describedby={errors.goal ? `${goalCounterId} ${errorId('goal')}` : goalCounterId}
          required
          rows={4}
          maxLength={WAITLIST_LIMITS.goalMax}
          value={values.goal}
          onChange={setText('goal')}
          readOnly={sending}
        />
        <p className="contact-form__counter" id={goalCounterId}>
          {values.goal.length}/{WAITLIST_LIMITS.goalMax}
        </p>
        <LimitAnnouncer length={values.goal.length} max={WAITLIST_LIMITS.goalMax} />
        {fieldError('goal')}
      </div>

      {radioGroup('start', START_OPTIONS, true)}
      {radioGroup('budget', BUDGET_OPTIONS, true)}

      <div>
        <label className="waitlist-form__option">
          <input
            type="checkbox"
            {...fieldProps('consent')}
            required
            disabled={sending}
            checked={values.consent}
            onChange={(event) => {
              const consent = event.target.checked;
              setValues((v) => ({ ...v, consent }));
            }}
          />
          <span>
            {CONSENT_TEXT} <Link to="/privacy">Privacy notice</Link>
          </span>
        </label>
        {fieldError('consent')}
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
          aria-describedby={challengeError ? errorId('challenge') : challengeHintId}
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
        {challengeHintId && (
          <p className="contact-form__hint" id={challengeHintId}>
            {NEW_QUESTION_TEXT}
          </p>
        )}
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

      <div aria-live="polite">{showInvalidNotice && <p className="contact-form__notice">Please check the highlighted fields.</p>}</div>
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
          Too many attempts. Please try again in an hour.
        </p>
      )}
      {status === 'error' && !questionMissing && (
        <p className="contact-form__notice" role="alert" tabIndex={-1} ref={noticeRef}>
          Something went wrong. Please try again, or use the <Link to="/contact">contact form</Link>.
        </p>
      )}

      <noscript>
        <p className="contact-form__notice">Please enable JavaScript to send this form.</p>
      </noscript>

      <button type="submit" className="cta-button" disabled={sending || !ready}>
        {sending ? 'Sending…' : 'Join the waitlist'}
      </button>
    </form>
  );
};

export default WaitlistForm;
