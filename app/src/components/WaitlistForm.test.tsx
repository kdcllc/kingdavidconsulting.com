import { configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHALLENGE_ENDPOINT, CHALLENGE_LIMITS } from '../site/contactContract';
import {
  CHALLENGE_ANSWER_FIELD,
  CHALLENGE_TOKEN_FIELD,
  CONSENT_TEXT,
  HONEYPOT_FIELD,
  WAITLIST_ENDPOINT,
  WAITLIST_QUESTIONS,
} from '../site/waitlistContract';
import { AGENT_KIT_FORM_INTRO } from '../content/agentKit';
import { SKILLS_REPO_URL } from '../content/company';
import { defined } from '../test/defined';
import WaitlistForm from './WaitlistForm';

// The waits after a submit chain several awaits; the 1000 ms default is too tight on a loaded machine.
configure({ asyncUtilTimeout: 3000 });

const postMock = vi.fn();
let issued = 0;
let clock = 1_000_000;

const reply = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body }) as unknown as Response;

const tree = (
  <MemoryRouter>
    <WaitlistForm />
  </MemoryRouter>
);

const setup = async () => {
  const view = render(tree);
  await screen.findByLabelText('Quick check: What is 1 + 4?');
  return view;
};

const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const pick = (name: string) => fireEvent.click(screen.getByLabelText(name));
const consentBox = () => screen.getByRole('checkbox', { name: new RegExp(CONSENT_TEXT.slice(0, 20)) });

const fill = (consent = true) => {
  type('Name', 'Ada Lovelace');
  type('Work email', 'ada@analytical.example');
  pick('Business (51–500)');
  pick('Individuals experimenting');
  pick('Cursor');
  pick('Claude Code');
  pick('Adoption Sprint');
  type(WAITLIST_QUESTIONS.goal, 'Ship faster.');
  if (consent) fireEvent.click(consentBox());
  type(/^Quick check/, '5');
};

// Move the stubbed clock past the minimum challenge age so submit does not wait.
const submit = () => {
  clock += CHALLENGE_LIMITS.minAgeMs + 1000;
  fireEvent.click(screen.getByRole('button', { name: 'Join the waitlist' }));
};

beforeEach(() => {
  issued = 0;
  clock = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => clock);
  postMock.mockResolvedValue(reply(200, { ok: true }));
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url !== CHALLENGE_ENDPOINT) return postMock(url, init) as Promise<Response>;
      issued += 1;
      return reply(200, { question: `What is ${issued} + 4?`, token: `tok-${issued}` });
    }),
  );
});

afterEach(() => {
  postMock.mockReset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('WaitlistForm', () => {
  it('renders on the server without fetching', () => {
    const html = renderToString(tree);
    expect(html).toContain('Quick check (loading…)');
    expect(html).toContain('Join the waitlist');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('names the form', async () => {
    await setup();
    expect(screen.getByRole('form', { name: AGENT_KIT_FORM_INTRO.heading })).toBeInTheDocument();
  });

  it('starts with consent unticked and blocks a submit without consent', async () => {
    await setup();
    expect(consentBox()).not.toBeChecked();
    expect(screen.getByRole('link', { name: 'Privacy notice' })).toHaveAttribute('href', '/privacy');
    fill(false);
    submit();
    expect(screen.getByText('Please tick the box so we can contact you.')).toBeInTheDocument();
    expect(consentBox()).toHaveAttribute('aria-invalid', 'true');
    expect(consentBox()).toHaveAccessibleDescription('Please tick the box so we can contact you.');
    expect(consentBox()).toHaveFocus();
    expect(postMock).not.toHaveBeenCalled();
  });

  it('posts the JSON with the source tags and shows the thank-you state', async () => {
    window.history.replaceState(null, '', '/agent-kit?ref=readme&utm_source=gh&utm_campaign=launch');
    await setup();
    fill();
    submit();
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('You’re on the list.');
    // Focus moves in an effect, which can run after the status is already in the DOM.
    await waitFor(() => expect(status).toHaveFocus());
    // Carries the scroll-margin-top rule; the offset itself is checked visually (jsdom has no layout).
    expect(status).toHaveClass('waitlist-form__sent');
    expect(screen.getByRole('link', { name: /install kdcllc\/skills for free/ })).toHaveAttribute('href', SKILLS_REPO_URL);
    expect(postMock).toHaveBeenCalledTimes(1);
    const [url, init] = postMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(WAITLIST_ENDPOINT);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', Accept: 'application/json' });
    expect(JSON.parse(init.body as string)).toEqual({
      name: 'Ada Lovelace',
      email: 'ada@analytical.example',
      orgType: 'biz_51_500',
      agentStage: 'experimenting',
      tools: ['cursor', 'claude_code'],
      help: 'adoption_sprint',
      goal: 'Ship faster.',
      start: '',
      budget: '',
      consent: true,
      ref: 'readme',
      utmSource: 'gh',
      utmCampaign: 'launch',
      [HONEYPOT_FIELD]: '',
      [CHALLENGE_TOKEN_FIELD]: 'tok-1',
      [CHALLENGE_ANSWER_FIELD]: '5',
    });
  });

  it('posts utm tags that follow a literal &amp; separator', async () => {
    window.history.replaceState(null, '', '/agent-kit?utm_source=github&amp;utm_campaign=skills&amp;ref=x');
    expect(window.location.search).toContain('&amp;');
    await setup();
    fill();
    submit();
    await screen.findByRole('status');
    const [, init] = postMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toMatchObject({ utmSource: 'github', utmCampaign: 'skills', ref: 'x' });
  });

  it('disables the button while sending', async () => {
    postMock.mockReturnValue(new Promise(() => {}));
    await setup();
    fill();
    submit();
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled();
  });

  it('does not let the answers change while the time-trap wait runs', async () => {
    const user = userEvent.setup();
    await setup();
    fill();
    // 2 s of the minimum age is left, so the edits below happen during the wait.
    clock += CHALLENGE_LIMITS.minAgeMs + 250 - 2000;
    fireEvent.click(screen.getByRole('button', { name: 'Join the waitlist' }));

    for (const label of ['Name', 'Work email', WAITLIST_QUESTIONS.goal, /^Quick check/]) {
      expect(screen.getByLabelText(label)).toHaveAttribute('readonly');
      await user.type(screen.getByLabelText(label), '9');
    }
    for (const control of [...screen.getAllByRole('radio'), ...screen.getAllByRole('checkbox')]) {
      expect(control).toBeDisabled();
    }
    await user.click(screen.getByLabelText('Cursor'));
    await user.click(consentBox());
    expect(screen.getByLabelText('Cursor')).toBeChecked();
    expect(consentBox()).toBeChecked();
    expect(screen.getByLabelText('Name')).toHaveValue('Ada Lovelace');
    expect(screen.getByLabelText(WAITLIST_QUESTIONS.goal)).toHaveValue('Ship faster.');
    expect(postMock).not.toHaveBeenCalled();
    await screen.findByRole('status', undefined, { timeout: 4000 });
    expect(postMock).toHaveBeenCalledTimes(1);
  }, 10_000);

  it('focuses a radio question when the server rejects it', async () => {
    postMock.mockResolvedValue(reply(400, { ok: false, error: 'invalid', fields: { orgType: 'invalid' } }));
    await setup();
    fill();
    submit();
    await waitFor(() => expect(screen.getAllByRole('radio')[0]).toHaveFocus());
  });

  it('announces the goal counter only when a threshold is crossed', async () => {
    const { container } = await setup();
    const region = defined(container.querySelector('p.visually-hidden[aria-live="polite"]'));
    const at = (length: number) => {
      type(WAITLIST_QUESTIONS.goal, 'a'.repeat(length));
      expect(screen.getByText(`${length}/300`)).not.toHaveAttribute('aria-live');
      return region.textContent;
    };
    expect(at(239)).toBe('');
    expect(at(240)).toBe('80% of the character limit used.');
    expect(at(284)).toBe('80% of the character limit used.');
    expect(at(285)).toBe('95% of the character limit used.');
    expect(at(300)).toBe('Character limit reached.');
  });

  it('renders a 400 field error from the server', async () => {
    postMock.mockResolvedValue(reply(400, { ok: false, error: 'invalid', fields: { email: 'invalid' } }));
    await setup();
    fill();
    submit();
    expect(await screen.findByText('Please enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByLabelText('Work email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Work email')).toHaveFocus();
  });

  it('fetches a new challenge on a challenge error', async () => {
    postMock.mockResolvedValue(reply(400, { ok: false, error: 'invalid', fields: { challenge: 'invalid' } }));
    await setup();
    fill();
    submit();
    await screen.findByLabelText('Quick check: What is 2 + 4?');
    expect(screen.getByText('Please answer the new question.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Quick check/)).toHaveValue('');
  });

  it.each([
    [429, { ok: false, error: 'rate_limited' }, 'Too many attempts. Please try again in an hour.'],
    [429, {}, 'Too many attempts. Please try again in an hour.'],
    [500, { ok: false, error: 'server' }, 'Something went wrong. Please try again, or use the contact form.'],
  ])('shows the message for a %i response with body %j', async (status, body, message) => {
    postMock.mockResolvedValue(reply(status, body));
    await setup();
    fill();
    submit();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(message));
  });

  const failures: [string, () => void][] = [
    ['a 429', () => postMock.mockResolvedValue(reply(429, { ok: false, error: 'rate_limited' }))],
    ['a 500', () => postMock.mockResolvedValue(reply(500, { ok: false, error: 'server' }))],
    ['a network error', () => postMock.mockRejectedValue(new TypeError('offline'))],
  ];

  it.each(failures)('says to answer the new question after %s', async (_name, arrange) => {
    arrange();
    await setup();
    fill();
    submit();
    await screen.findByLabelText('Quick check: What is 2 + 4?');
    expect(screen.getByText('Please answer the new question.')).toBeVisible();
    expect(screen.getByLabelText(/^Quick check/)).toHaveValue('');
    expect(screen.getByLabelText(/^Quick check/)).toHaveAccessibleDescription('Please answer the new question.');
  });

  // The first challenge loads; every later one fails.
  const failChallengeReload = () =>
    vi.mocked(fetch).mockImplementation(async (url, init) => {
      if (url !== CHALLENGE_ENDPOINT) return postMock(url, init) as Promise<Response>;
      issued += 1;
      return issued === 1 ? reply(200, { question: 'What is 1 + 4?', token: 'tok-1' }) : reply(500, {});
    });

  it.each([
    ...failures,
    ['a challenge error', () => postMock.mockResolvedValue(reply(400, { ok: false, error: 'invalid', fields: { challenge: 'invalid' } }))],
  ] as [string, () => void][])('shows only the load error when the reload after %s fails', async (_name, arrange) => {
    arrange();
    failChallengeReload();
    await setup();
    fill();
    submit();
    expect(await screen.findByText(/We could not load the quick check/)).toBeInTheDocument();
    expect(screen.queryByText('Please answer the new question.')).not.toBeInTheDocument();
    expect(screen.queryByText('Please check the highlighted fields.')).not.toBeInTheDocument();
    // Only the load error is left (no rate-limit or error notice), and it has focus.
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('We could not load the quick check.');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.getByLabelText('Quick check')).toHaveAttribute('readonly');
    expect(screen.getByLabelText(/^Quick check/)).not.toHaveAttribute('aria-invalid');
    expect(screen.getByLabelText(/^Quick check/)).not.toHaveAttribute('aria-describedby');
  });

  it('keeps other field errors when the reload after a challenge error fails', async () => {
    postMock.mockResolvedValue(reply(400, { ok: false, error: 'invalid', fields: { email: 'invalid', challenge: 'invalid' } }));
    failChallengeReload();
    await setup();
    fill();
    submit();
    expect(await screen.findByText(/We could not load the quick check/)).toBeInTheDocument();
    expect(screen.getByText('Please check the highlighted fields.')).toBeInTheDocument();
    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();
  });

  it('shows the error message with a contact link on a network failure', async () => {
    postMock.mockRejectedValue(new TypeError('offline'));
    await setup();
    fill();
    submit();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong.'));
    expect(screen.getByRole('link', { name: 'contact form' })).toHaveAttribute('href', '/contact');
  });

  it('counts the goal characters and caps them at 300', async () => {
    await setup();
    const goal = screen.getByLabelText(WAITLIST_QUESTIONS.goal);
    expect(goal).toHaveAttribute('maxlength', '300');
    expect(screen.getByText('0/300')).toBeInTheDocument();
    type(WAITLIST_QUESTIONS.goal, 'abcde');
    expect(screen.getByText('5/300')).toBeInTheDocument();
  });

  it('has a hidden honeypot and marks optional questions', async () => {
    const { container } = await setup();
    const trap = defined(container.querySelector(`input[name="${HONEYPOT_FIELD}"]`));
    expect(trap).toHaveAttribute('tabindex', '-1');
    expect(trap).toHaveAttribute('autocomplete', 'off');
    expect(trap.closest('div')).toHaveClass('contact-form__trap');
    expect(trap.closest('div')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('group', { name: `${WAITLIST_QUESTIONS.start} (optional)` })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: `${WAITLIST_QUESTIONS.budget} (optional)` })).toBeInTheDocument();
  });
});
