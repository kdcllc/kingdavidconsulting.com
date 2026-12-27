import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, vi } from 'vitest';
import App from '../App';
import { CHALLENGE_ENDPOINT, CHALLENGE_LIMITS, CONTACT_ENDPOINT, STATUS, validateContact } from '../site/contactContract';
import type { ApiResponse } from '../site/contactContract';
import { defined } from './defined';

type Responder = (body: unknown) => { status: number; body: ApiResponse | null };

// Mirrors the real handler: validate with the shared contract, then reply.
const realLike: Responder = (body) => {
  const v = validateContact(body);
  return v.ok ? { status: 200, body: { ok: true } } : { status: 400, body: { ok: false, error: 'invalid', fields: v.errors } };
};

const stubFetch = (responder: Responder) => {
  const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    if (url === CHALLENGE_ENDPOINT) {
      return { ok: true, status: 200, json: async () => ({ question: 'What is 3 + 4?', token: 'tok-1' }) } as Response;
    }
    expect(url).toBe(CONTACT_ENDPOINT);
    const r = responder(JSON.parse(String(init.body)));
    return { ok: r.status < 300, status: r.status, json: async () => r.body } as Response;
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const renderContact = () =>
  render(
    <MemoryRouter initialEntries={['/contact']}>
      <App />
    </MemoryRouter>,
  );

// Answers the Quick check and moves the clock past the time-trap wait (minAgeMs + 250).
const fillValid = async (user: ReturnType<typeof userEvent.setup>, email = 'ada@example.com') => {
  await user.type(await screen.findByLabelText('Name'), 'Ada Lovelace');
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Message'), 'Hello, I would like to talk.');
  await user.type(await screen.findByLabelText('Quick check: What is 3 + 4?'), '7');
  dateNow.mockReturnValue(realNow() + CHALLENGE_LIMITS.minAgeMs + 1000);
};

const realNow = Date.now.bind(Date);
let dateNow: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  dateNow = vi.spyOn(Date, 'now').mockImplementation(realNow);
});

afterEach(() => {
  dateNow.mockRestore();
  vi.unstubAllGlobals();
});

describe('contact flow (browser form <-> API contract)', () => {
  it('shows the success message after a valid submission', async () => {
    const fetchMock = stubFetch(realLike);
    const user = userEvent.setup();
    renderContact();
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    expect(await screen.findByText(STATUS.sent.body)).toBeInTheDocument();
    const posts = fetchMock.mock.calls.filter(([url]) => url === CONTACT_ENDPOINT);
    expect(posts).toHaveLength(1);
    const sent = JSON.parse(String(defined(posts[0])[1]?.body));
    expect(sent).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      kdc_hp: '',
      challengeToken: 'tok-1',
      challengeAnswer: '7',
    });
  });

  it('renders a server-side field error next to the email input', async () => {
    stubFetch(() => ({ status: 400, body: { ok: false, error: 'invalid', fields: { email: 'invalid' } } }));
    const user = userEvent.setup();
    renderContact();
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    const email = screen.getByLabelText('Email');
    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'));
    const errorId = email.getAttribute('aria-describedby');
    expect(errorId).toBeTruthy();
    expect(document.getElementById(errorId as string)).toHaveTextContent('Please enter a valid email address.');
    expect(screen.queryByText(STATUS.sent.body)).not.toBeInTheDocument();
  });

  it('shows the try-again message without an email on a 500 response', async () => {
    stubFetch(() => ({ status: 500, body: { ok: false, error: 'server' } }));
    const user = userEvent.setup();
    renderContact();
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Your message was not sent. Please try again in a few minutes.');
    expect(alert.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it('has no iframe and no Bookings link on /contact', async () => {
    stubFetch(realLike);
    renderContact();
    await screen.findByLabelText('Name');
    expect(document.querySelector('iframe')).toBeNull();
    const hrefs = Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.some((h) => /bookings/i.test(h))).toBe(false);
    expect(document.body.textContent).not.toMatch(/bookings/i);
  });
});
