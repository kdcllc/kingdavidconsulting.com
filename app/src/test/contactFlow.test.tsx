import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import App from '../App';
import { CONTACT_ENDPOINT, STATUS, validateContact } from '../site/contactContract';
import type { ApiResponse } from '../site/contactContract';
import { CONTACT_EMAIL } from '../site/contact';

type Responder = (body: unknown) => { status: number; body: ApiResponse | null };

// Mirrors the real handler: validate with the shared contract, then reply.
const realLike: Responder = (body) => {
  const v = validateContact(body);
  return v.ok ? { status: 200, body: { ok: true } } : { status: 400, body: { ok: false, error: 'invalid', fields: v.errors } };
};

const stubFetch = (responder: Responder) => {
  const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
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

const fillValid = async (user: ReturnType<typeof userEvent.setup>, email = 'ada@example.com') => {
  await user.type(await screen.findByLabelText('Name'), 'Ada Lovelace');
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Message'), 'Hello, I would like to talk.');
};

describe('contact flow (browser form <-> API contract)', () => {
  it('shows the success message after a valid submission', async () => {
    const fetchMock = stubFetch(realLike);
    const user = userEvent.setup();
    renderContact();
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    expect(await screen.findByText(STATUS.sent.body)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(sent).toMatchObject({ name: 'Ada Lovelace', email: 'ada@example.com', kdc_hp: '' });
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

  it('shows the fallback email on a 500 response', async () => {
    stubFetch(() => ({ status: 500, body: { ok: false, error: 'server' } }));
    const user = userEvent.setup();
    renderContact();
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('could not be sent');
    expect(alert.querySelector(`a[href="mailto:${CONTACT_EMAIL}"]`)).not.toBeNull();
  });

  it('has no iframe and no Bookings link on /contact', async () => {
    renderContact();
    await screen.findByLabelText('Name');
    expect(document.querySelector('iframe')).toBeNull();
    const hrefs = Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.some((h) => /bookings/i.test(h))).toBe(false);
    expect(document.body.textContent).not.toMatch(/bookings/i);
  });
});
