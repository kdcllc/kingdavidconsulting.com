import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHALLENGE_ANSWER_FIELD,
  CHALLENGE_ENDPOINT,
  CHALLENGE_LIMITS,
  CHALLENGE_TOKEN_FIELD,
  CONTACT_ENDPOINT,
  HONEYPOT_FIELD,
  LIMITS,
  STATUS,
} from '../site/contactContract';
import ContactForm from './ContactForm';
import { defined } from '../test/defined';

const fetchMock = vi.fn();
const postMock = vi.fn();
const challengeMock = vi.fn();

const jsonResponse = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as unknown as Response;

let issued = 0;
const nextChallenge = () => {
  issued += 1;
  return jsonResponse({ question: `What is ${issued} + 4?`, token: `tok-${issued}` });
};

let clock = 1_000_000;

const fill = (overrides: Partial<Record<'name' | 'email' | 'company' | 'message', string>> = {}) => {
  const v = { name: 'Ada Lovelace', email: 'ada@example.com', company: 'Analytical', message: 'We need help with Azure.', ...overrides };
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: v.name } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: v.email } });
  fireEvent.change(screen.getByLabelText('Company (optional)'), { target: { value: v.company } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: v.message } });
};

const answerInput = () => screen.getByLabelText(/^Quick check/);
const answer = (value: string) => fireEvent.change(answerInput(), { target: { value } });
const click = () => fireEvent.click(screen.getByRole('button', { name: /send message|sending/i }));

// Pass the time-trap wait by moving the stubbed clock past minAgeMs + 250.
const submit = () => {
  clock += CHALLENGE_LIMITS.minAgeMs + 1000;
  click();
};

const readyForm = async () => {
  const view = setup();
  await screen.findByLabelText('Quick check: What is 1 + 4?');
  return view;
};

beforeEach(() => {
  issued = 0;
  clock = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => clock);
  challengeMock.mockImplementation(async () => nextChallenge());
  postMock.mockResolvedValue(jsonResponse({ ok: true }));
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
    url === CHALLENGE_ENDPOINT ? challengeMock(url, init) : postMock(url, init),
  );
});

afterEach(() => {
  fetchMock.mockReset();
  postMock.mockReset();
  challengeMock.mockReset();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
  window.sessionStorage.clear();
});

const setup = () => {
  vi.stubGlobal('fetch', fetchMock);
  return render(<ContactForm />);
};

describe('ContactForm', () => {
  it('renders a post form to the endpoint with labelled fields and limits', async () => {
    const { container } = await readyForm();
    const form = container.querySelector('form')!;
    expect(form).toHaveAttribute('method', 'post');
    expect(form).toHaveAttribute('action', CONTACT_ENDPOINT);
    expect(screen.getByLabelText('Name')).toBeRequired();
    expect(screen.getByLabelText('Name')).toHaveAttribute('maxlength', String(LIMITS.nameMax));
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Email')).toBeRequired();
    expect(screen.getByLabelText('Company (optional)')).not.toBeRequired();
    expect(screen.getByLabelText('Topic')).toHaveValue('other');
    expect(screen.getByLabelText('Message')).toHaveAttribute('maxlength', String(LIMITS.messageMax));
    expect(screen.getByLabelText('Message').tagName).toBe('TEXTAREA');
  });

  it('omits noValidate in server-rendered HTML and sets it after mount', async () => {
    const html = renderToString(<ContactForm />);
    expect(html).toMatch(/<form[^>]*action="\/api\/contact"/);
    expect(html).not.toMatch(/novalidate/i);
    expect(html).toMatch(/<input[^>]*type="email"[^>]*required/);

    const { container } = await readyForm();
    expect(container.querySelector('form')).toHaveAttribute('novalidate');
  });

  it('renders the loading challenge and the noscript notice in server-rendered HTML', () => {
    const html = renderToString(<ContactForm />);
    expect(html).toContain('Quick check (loading…)');
    expect(html).toMatch(/<noscript>.*Please enable JavaScript to send this form\..*<\/noscript>/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('falls back to the general alert when an invalid response has no known field', async () => {
    postMock.mockResolvedValue(jsonResponse({ ok: false, error: 'invalid', fields: { form: 'invalid' } }));
    await readyForm();
    fill();
    answer('5');
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Your message was not sent. Please try again in a few minutes.');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled());
  });

  it('falls back to the general alert when an invalid response has no fields', async () => {
    postMock.mockResolvedValue(jsonResponse({ ok: false, error: 'invalid' }));
    await readyForm();
    fill();
    answer('5');
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Your message was not sent.');
  });

  it('has a honeypot field that is off-screen, untabbable and hidden from assistive tech', () => {
    const { container } = setup();
    const trap = container.querySelector(`input[name="${HONEYPOT_FIELD}"]`) as HTMLInputElement;
    expect(trap).not.toBeNull();
    expect(trap.type).toBe('text');
    expect(trap).toHaveAttribute('tabindex', '-1');
    expect(trap).toHaveAttribute('autocomplete', 'off');
    expect(trap).toHaveAttribute('aria-hidden', 'true');
    expect(trap.closest('.contact-form__trap')).not.toBeNull();
  });

  it('blocks submit on client validation, shows inline errors and focuses the first invalid field', async () => {
    await readyForm();
    fill({ name: '', email: 'not-an-email', message: 'short' });
    submit();
    expect(postMock).not.toHaveBeenCalled();
    const name = screen.getByLabelText('Name');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(name.getAttribute('aria-describedby')!)).toHaveTextContent('required');
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    const message = screen.getByLabelText('Message');
    expect(message).toHaveAttribute('aria-invalid', 'true');
    const ids = message.getAttribute('aria-describedby')!.split(/\s+/);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toMatch(/-message-hint$/);
    expect(ids[1]).toMatch(/-message-error$/);
    expect(document.getElementById(defined(ids[1]))).toBeInTheDocument();
    expect(answerInput()).toHaveAttribute('aria-invalid', 'true');
    expect(document.activeElement).toBe(name);
  });

  it('states the minimum message length in a hint linked by aria-describedby', () => {
    setup();
    const message = screen.getByLabelText('Message');
    const hintId = defined(message.getAttribute('aria-describedby')!.split(/\s+/)[0]);
    const hint = document.getElementById(hintId)!;
    expect(hint).toHaveClass('contact-form__hint');
    expect(hint).toHaveTextContent(`At least ${LIMITS.messageMin} characters.`);
    expect(message).toHaveAttribute('minlength', String(LIMITS.messageMin));
  });

  it('shows a live counter only once the message passes 80% of the limit', () => {
    const { container } = setup();
    const message = screen.getByLabelText('Message');
    const threshold = Math.floor(LIMITS.messageMax * 0.8);
    fireEvent.change(message, { target: { value: 'a'.repeat(threshold) } });
    expect(container.querySelector('.contact-form__counter')).toBeNull();
    fireEvent.change(message, { target: { value: 'a'.repeat(threshold + 1) } });
    const counter = container.querySelector('.contact-form__counter')!;
    expect(counter).not.toHaveAttribute('aria-live');
    expect(counter).toHaveTextContent(`${threshold + 1}/${LIMITS.messageMax}`);
  });

  it('announces the counter only when a threshold is crossed', () => {
    const { container } = setup();
    const message = screen.getByLabelText('Message');
    const region = defined(container.querySelector('p.visually-hidden[aria-live="polite"]'));
    const max = LIMITS.messageMax;
    const at = (length: number) => {
      fireEvent.change(message, { target: { value: 'a'.repeat(length) } });
      return region.textContent;
    };
    expect(at(max * 0.8 - 1)).toBe('');
    expect(at(max * 0.8)).toBe('80% of the character limit used.');
    expect(at(max * 0.95 - 1)).toBe('80% of the character limit used.');
    expect(at(max * 0.95)).toBe('95% of the character limit used.');
    expect(at(max - 1)).toBe('95% of the character limit used.');
    expect(at(max)).toBe('Character limit reached.');
    expect(at(10)).toBe('');
  });

  it('does not let the fields change while the time-trap wait runs', async () => {
    const user = userEvent.setup();
    await readyForm();
    fill();
    answer('5');
    // 1 s of the minimum age is left, so the edits below happen during the wait.
    clock += CHALLENGE_LIMITS.minAgeMs + 250 - 1000;
    click();

    const fields = [screen.getByLabelText('Name'), screen.getByLabelText('Email'), screen.getByLabelText('Company (optional)')];
    for (const field of [...fields, screen.getByLabelText('Message'), answerInput()]) {
      expect(field).toHaveAttribute('readonly');
      await user.type(field, '9');
    }
    await user.selectOptions(screen.getByLabelText('Topic'), 'copilot');
    expect(screen.getByLabelText('Topic')).toBeDisabled();
    expect(screen.getByLabelText('Topic')).toHaveValue('other');
    expect(screen.getByLabelText('Name')).toHaveValue('Ada Lovelace');
    expect(screen.getByLabelText('Message')).toHaveValue('We need help with Azure.');
    expect(answerInput()).toHaveValue('5');
    expect(postMock).not.toHaveBeenCalled();
    await screen.findByRole('status', undefined, { timeout: 3000 });
    expect(postMock).toHaveBeenCalledTimes(1);
  });

  it('focuses the topic when the server rejects it', async () => {
    postMock.mockResolvedValue(jsonResponse({ ok: false, error: 'invalid', fields: { topic: 'invalid' } }));
    await readyForm();
    fill();
    answer('5');
    submit();
    await waitFor(() => expect(screen.getByLabelText('Topic')).toHaveFocus());
  });

  it('marks the form aria-busy only while sending', async () => {
    let resolve!: (r: Response) => void;
    postMock.mockReturnValue(new Promise<Response>((r) => (resolve = r)));
    const { container } = await readyForm();
    const form = container.querySelector('form')!;
    expect(form).not.toHaveAttribute('aria-busy', 'true');
    fill();
    answer('5');
    submit();
    await screen.findByRole('button', { name: 'Sending…' });
    expect(form).toHaveAttribute('aria-busy', 'true');
    resolve(jsonResponse({ ok: false, error: 'server' }));
    await screen.findByRole('alert');
    expect(form).not.toHaveAttribute('aria-busy', 'true');
  });

  it('posts JSON on success, shows Sending while in flight, then a status message', async () => {
    let resolve!: (r: Response) => void;
    postMock.mockReturnValue(new Promise<Response>((r) => (resolve = r)));
    await readyForm();
    fill();
    answer(' 5 ');
    submit();

    const sending = await screen.findByRole('button', { name: 'Sending…' });
    expect(sending).toBeDisabled();
    expect(postMock).toHaveBeenCalledTimes(1);
    const [url, init] = postMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(CONTACT_ENDPOINT);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'content-type': 'application/json', accept: 'application/json' });
    expect(JSON.parse(init.body as string)).toEqual({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      company: 'Analytical',
      topic: 'other',
      message: 'We need help with Azure.',
      [HONEYPOT_FIELD]: '',
      [CHALLENGE_TOKEN_FIELD]: 'tok-1',
      [CHALLENGE_ANSWER_FIELD]: '5',
    });

    resolve(jsonResponse({ ok: true }));
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent(STATUS.sent.title);
    expect(status).toHaveTextContent(STATUS.sent.body);
    expect(screen.queryByLabelText('Name')).toBeNull();
  });

  it('shows server field errors for an invalid response and keeps the challenge and answer', async () => {
    postMock.mockResolvedValue(jsonResponse({ ok: false, error: 'invalid', fields: { email: 'invalid' } }));
    await readyForm();
    fill();
    answer('5');
    submit();
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled();
    expect(challengeMock).toHaveBeenCalledTimes(1);
    expect(answerInput()).toHaveValue('5');
    expect(screen.getByLabelText('Quick check: What is 1 + 4?')).toBeInTheDocument();
  });

  it('shows a try-again-later message when rate limited and refetches the challenge', async () => {
    postMock.mockResolvedValue(jsonResponse({ ok: false, error: 'rate_limited' }));
    await readyForm();
    fill();
    answer('5');
    submit();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/too many messages.*try again later/i);
    expect(alert.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(alert).toHaveAttribute('tabindex', '-1');
    await waitFor(() => expect(document.activeElement).toBe(alert));
    expect(await screen.findByLabelText('Quick check: What is 2 + 4?')).toHaveValue('');
    expect(challengeMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    [
      'a 429 with a non-JSON body',
      429,
      async () => {
        throw new SyntaxError('bad');
      },
    ],
    ['a 429 with a rate_limited body', 429, async () => ({ ok: false, error: 'rate_limited' })],
    ['a 400 with a rate_limited body (fallback)', 400, async () => ({ ok: false, error: 'rate_limited' })],
  ])('shows the rate-limit notice for %s', async (_name, status, json) => {
    postMock.mockResolvedValue({ ok: false, status, json } as unknown as Response);
    await readyForm();
    fill();
    answer('5');
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(/too many messages.*try again later/i);
    expect(await screen.findByLabelText('Quick check: What is 2 + 4?')).toHaveValue('');
  });

  it('shows a try-again alert without an email on a server error and refetches', async () => {
    postMock.mockResolvedValue(jsonResponse({ ok: false, error: 'server' }));
    await readyForm();
    fill();
    answer('5');
    submit();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Your message was not sent. Please try again in a few minutes.');
    expect(alert.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(alert).toHaveAttribute('tabindex', '-1');
    await waitFor(() => expect(document.activeElement).toBe(alert));
    expect(await screen.findByLabelText('Quick check: What is 2 + 4?')).toHaveValue('');
  });

  it('shows the try-again alert on a network failure and refetches', async () => {
    postMock.mockRejectedValue(new TypeError('network'));
    await readyForm();
    fill();
    answer('5');
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Your message was not sent. Please try again in a few minutes.');
    expect(await screen.findByLabelText('Quick check: What is 2 + 4?')).toHaveValue('');
    expect(challengeMock).toHaveBeenCalledTimes(2);
  });

  it('shows the alert with fallback on a non-JSON response', async () => {
    postMock.mockResolvedValue({
      json: async () => {
        throw new SyntaxError('bad');
      },
    } as unknown as Response);
    await readyForm();
    fill();
    answer('5');
    submit();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it.each([
    ['429', () => postMock.mockResolvedValue({ ok: false, status: 429, json: async () => ({ ok: false, error: 'rate_limited' }) })],
    ['500', () => postMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({ ok: false, error: 'server' }) })],
    ['network failure', () => postMock.mockRejectedValue(new Error('offline'))],
  ])('shows only the load error, focused, when the reload fails after a %s', async (_name, failPost) => {
    failPost();
    await readyForm();
    challengeMock.mockRejectedValue(new Error('offline'));
    fill();
    answer('5');
    submit();
    const loadError = (await screen.findByText(/We could not load the quick check/)).closest('p');
    await waitFor(() => expect(loadError).toHaveFocus());
    expect(screen.getAllByRole('alert')).toEqual([loadError]);
  });

  it('drops the answer-the-new-question error when that question fails to load', async () => {
    postMock.mockResolvedValue(jsonResponse({ ok: false, error: 'invalid', fields: { challenge: 'invalid' } }));
    await readyForm();
    challengeMock.mockRejectedValue(new Error('offline'));
    fill();
    answer('5');
    submit();
    const loadError = (await screen.findByText(/We could not load the quick check/)).closest('p');
    await waitFor(() => expect(loadError).toHaveFocus());
    expect(screen.queryByText(/answer the new question/)).not.toBeInTheDocument();
    expect(answerInput()).not.toHaveAttribute('aria-invalid');
    expect(answerInput()).not.toHaveAttribute('aria-describedby');
  });

  it('applies a valid ?topic= after mount and ignores an invalid one', async () => {
    window.history.replaceState(null, '', '/contact?topic=copilot');
    const { unmount } = setup();
    await waitFor(() => expect(screen.getByLabelText('Topic')).toHaveValue('copilot'));
    unmount();

    window.history.replaceState(null, '', '/contact?topic=bogus');
    render(<ContactForm />);
    expect(screen.getByLabelText('Topic')).toHaveValue('other');
  });
});

describe('ContactForm attribution', () => {
  const send = async () => {
    fill();
    answer('5');
    submit();
    await screen.findByRole('status');
    return JSON.parse((postMock.mock.calls[0] as [string, RequestInit])[1].body as string) as Record<string, unknown>;
  };

  it('posts the stored first-touch attribution over the current URL', async () => {
    window.sessionStorage.setItem('kdc_attribution', JSON.stringify({ source: 'nuget', landingPath: '/work' }));
    window.history.replaceState(null, '', '/contact?utm_source=github');
    await readyForm();
    expect((await send()).attribution).toEqual({ source: 'nuget', landingPath: '/work' });
  });

  it('falls back to the current URL when nothing is stored', async () => {
    window.history.replaceState(null, '', '/contact?utm_source=nuget&utm_medium=readme&utm_campaign=cronscheduler.aspnetcore');
    await readyForm();
    expect((await send()).attribution).toEqual({
      source: 'nuget',
      medium: 'readme',
      campaign: 'cronscheduler.aspnetcore',
      landingPath: '/contact',
    });
  });

  it('omits the key without attribution', async () => {
    await readyForm();
    expect(await send()).not.toHaveProperty('attribution');
  });

  it('still sends when sessionStorage throws on access', async () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    await readyForm();
    expect(await send()).not.toHaveProperty('attribution');
    vi.restoreAllMocks();
  });
});

describe('ContactForm quick check', () => {
  it('goes from loading to ready with the question in the label and submit enabled', async () => {
    let resolve!: (r: Response) => void;
    challengeMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));
    setup();
    expect(screen.getByLabelText('Quick check (loading…)')).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();

    resolve(jsonResponse({ question: 'What is 3 + 4?', token: 't' }));
    const input = await screen.findByLabelText('Quick check: What is 3 + 4?');
    expect(input).not.toHaveAttribute('readonly');
    expect(input).toHaveAttribute('name', CHALLENGE_ANSWER_FIELD);
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    expect(input).toHaveAttribute('pattern', '[0-9]*');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(input).toHaveAttribute('maxlength', String(CHALLENGE_LIMITS.answerMaxLength));
    expect(input).toBeRequired();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled();
    expect(challengeMock).toHaveBeenCalledTimes(1);
    expect(challengeMock.mock.calls[0]).toEqual([CHALLENGE_ENDPOINT, { headers: { accept: 'application/json' }, cache: 'no-store' }]);
  });

  it('is unavailable for non-2xx, bad JSON, wrong shape and network errors, and Try again refetches', async () => {
    const bad: Array<() => Promise<unknown>> = [
      async () => ({ ok: false, status: 500, json: async () => ({ question: 'q', token: 't' }) }),
      async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('bad');
        },
      }),
      async () => jsonResponse({ question: '', token: 't' }),
      async () => {
        throw new TypeError('network');
      },
    ];
    for (const failure of bad) {
      challengeMock.mockReset();
      challengeMock.mockImplementationOnce(failure).mockImplementation(async () => nextChallenge());
      const { unmount } = setup();
      expect(await screen.findByRole('alert')).toHaveTextContent('We could not load the quick check.');
      expect(screen.getByLabelText('Quick check')).toHaveAttribute('readonly');
      expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
      const retry = screen.getByRole('button', { name: 'Try again' });
      expect(retry).toHaveAttribute('type', 'button');
      fireEvent.click(retry);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(await screen.findByLabelText(/^Quick check: What is/)).toBeInTheDocument();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(challengeMock).toHaveBeenCalledTimes(2);
      unmount();
    }
  });

  it('ignores a challenge response that arrives after unmount', async () => {
    let resolve!: (r: Response) => void;
    challengeMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = setup();
    unmount();
    vi.mocked(Date.now).mockClear();
    await act(async () => {
      resolve(jsonResponse({ question: 'q', token: 't' }));
    });
    expect(errorSpy).not.toHaveBeenCalled();
    expect(Date.now).not.toHaveBeenCalled();
  });

  it('ignores a stale response from an older fetch once a newer one started', async () => {
    const pending: Array<(r: Response) => void> = [];
    challengeMock.mockImplementation(() => new Promise<Response>((r) => pending.push(r)));
    vi.stubGlobal('fetch', fetchMock);
    render(
      <StrictMode>
        <ContactForm />
      </StrictMode>,
    );
    await waitFor(() => expect(pending).toHaveLength(2));
    await act(async () => {
      defined(pending[1])(jsonResponse({ question: 'New?', token: 'new' }));
    });
    await act(async () => {
      defined(pending[0])(jsonResponse({ question: 'Old?', token: 'old' }));
    });
    expect(screen.getByLabelText('Quick check: New?')).toBeInTheDocument();
    expect(screen.queryByLabelText('Quick check: Old?')).toBeNull();
  });

  it('requires a numeric answer on the client and sends nothing', async () => {
    await readyForm();
    for (const bad of ['', '   ', 'abc', '1.5', '-2']) {
      fill();
      answer(bad);
      submit();
      expect(postMock).not.toHaveBeenCalled();
      expect(answerInput()).toHaveAttribute('aria-invalid', 'true');
      expect(document.getElementById(answerInput().getAttribute('aria-describedby')!)).toHaveTextContent(
        'Please answer the quick check with a number.',
      );
      expect(document.activeElement).toBe(answerInput());
    }
  });

  it('on a challenge invalid response shows the error, refetches, clears the answer and focuses it', async () => {
    postMock.mockResolvedValue(jsonResponse({ ok: false, error: 'invalid', fields: { challenge: 'invalid' } }));
    await readyForm();
    fill();
    answer('9');
    submit();
    expect(await screen.findByText('That answer was not right. Please answer the new question.')).toBeInTheDocument();
    const input = await screen.findByLabelText('Quick check: What is 2 + 4?');
    expect(input).toHaveValue('');
    expect(challengeMock).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(document.activeElement).toBe(input));
    expect(screen.getByLabelText('Name')).toHaveValue('Ada Lovelace');
  });

  it('on a challenge expired response shows the expired text and refetches', async () => {
    postMock.mockResolvedValue(jsonResponse({ ok: false, error: 'invalid', fields: { challenge: 'expired' } }));
    await readyForm();
    fill();
    answer('9');
    submit();
    expect(await screen.findByText('That check expired. Please answer the new question.')).toBeInTheDocument();
    expect(await screen.findByLabelText('Quick check: What is 2 + 4?')).toHaveValue('');
  });

  it('uses the generic expired text for other fields', async () => {
    postMock.mockResolvedValue(jsonResponse({ ok: false, error: 'invalid', fields: { name: 'expired' } }));
    await readyForm();
    fill();
    answer('9');
    submit();
    expect(await screen.findByText('This has expired. Please try again.')).toBeInTheDocument();
    expect(challengeMock).toHaveBeenCalledTimes(1);
  });
});

describe('ContactForm time-trap guard', () => {
  const setupFake = async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(new Date(2026, 0, 1));
    vi.stubGlobal('fetch', fetchMock);
    const view = render(<ContactForm />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByLabelText('Quick check: What is 1 + 4?')).toBeInTheDocument();
    return view;
  };

  beforeEach(() => {
    vi.mocked(Date.now).mockRestore();
  });

  it('waits out the remaining time before posting, showing Sending meanwhile', async () => {
    await setupFake();
    fill();
    answer('5');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    click();
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2249);
    });
    expect(postMock).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(postMock).toHaveBeenCalledTimes(1);
  });

  it('posts at once when the challenge is old enough', async () => {
    await setupFake();
    fill();
    answer('5');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHALLENGE_LIMITS.minAgeMs + 250);
    });
    await act(async () => {
      click();
    });
    expect(postMock).toHaveBeenCalledTimes(1);
  });

  it('cancels the wait on unmount', async () => {
    const { unmount } = await setupFake();
    fill();
    answer('5');
    click();
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(postMock).not.toHaveBeenCalled();
  });
});
