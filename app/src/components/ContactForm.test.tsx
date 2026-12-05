import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTACT_ENDPOINT, HONEYPOT_FIELD, LIMITS, STATUS } from '../site/contactContract';
import ContactForm from './ContactForm';

const fetchMock = vi.fn();

const jsonResponse = (body: unknown) => ({ json: async () => body }) as unknown as Response;

const fill = (overrides: Partial<Record<'name' | 'email' | 'company' | 'message', string>> = {}) => {
  const v = { name: 'Ada Lovelace', email: 'ada@example.com', company: 'Analytical', message: 'We need help with Azure.', ...overrides };
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: v.name } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: v.email } });
  fireEvent.change(screen.getByLabelText('Company (optional)'), { target: { value: v.company } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: v.message } });
};

const submit = () => fireEvent.click(screen.getByRole('button', { name: /send message|sending/i }));

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const setup = () => {
  vi.stubGlobal('fetch', fetchMock);
  return render(<ContactForm />);
};

describe('ContactForm', () => {
  it('renders a post form to the endpoint with labelled fields and limits', () => {
    const { container } = setup();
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
    const { renderToString } = await import('react-dom/server');
    const html = renderToString(<ContactForm />);
    expect(html).toMatch(/<form[^>]*action="\/api\/contact"/);
    expect(html).not.toMatch(/novalidate/i);
    expect(html).toMatch(/<input[^>]*type="email"[^>]*required/);

    const { container } = setup();
    expect(container.querySelector('form')).toHaveAttribute('novalidate');
  });

  it('falls back to the general alert when an invalid response has no known field', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: false, error: 'invalid', fields: { form: 'invalid' } }));
    setup();
    fill();
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Your message was not sent. Please try again in a few minutes.');
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled();
  });

  it('falls back to the general alert when an invalid response has no fields', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: false, error: 'invalid' }));
    setup();
    fill();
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

  it('blocks submit on client validation, shows inline errors and focuses the first invalid field', () => {
    setup();
    fill({ name: '', email: 'not-an-email', message: 'short' });
    submit();
    expect(fetchMock).not.toHaveBeenCalled();
    const name = screen.getByLabelText('Name');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(name.getAttribute('aria-describedby')!)).toHaveTextContent('required');
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Message')).toHaveAttribute('aria-invalid', 'true');
    expect(document.activeElement).toBe(name);
  });

  it('posts JSON on success, shows Sending while in flight, then a status message', async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (resolve = r)));
    setup();
    fill();
    submit();

    const sending = await screen.findByRole('button', { name: 'Sending…' });
    expect(sending).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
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
    });

    resolve(jsonResponse({ ok: true }));
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent(STATUS.sent.title);
    expect(status).toHaveTextContent(STATUS.sent.body);
    expect(screen.queryByLabelText('Name')).toBeNull();
  });

  it('shows server field errors for an invalid response', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: false, error: 'invalid', fields: { email: 'invalid' } }));
    setup();
    fill();
    submit();
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled();
  });

  it('shows a try-again-later message when rate limited', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: false, error: 'rate_limited' }));
    setup();
    fill();
    submit();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/too many messages.*try again later/i);
    expect(alert.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it('shows a try-again alert without an email on a server error', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: false, error: 'server' }));
    setup();
    fill();
    submit();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Your message was not sent. Please try again in a few minutes.');
    expect(alert.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it('shows the try-again alert on a network failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('network'));
    setup();
    fill();
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Your message was not sent. Please try again in a few minutes.');
  });

  it('shows the alert with fallback on a non-JSON response', async () => {
    fetchMock.mockResolvedValue({ json: async () => { throw new SyntaxError('bad'); } } as unknown as Response);
    setup();
    fill();
    submit();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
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
