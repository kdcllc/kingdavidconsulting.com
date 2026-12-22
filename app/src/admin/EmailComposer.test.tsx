import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import EmailComposer from './EmailComposer';
import { ApiError, RecentlyEmailedError } from './api';
import { EMAIL_TEMPLATES, fillTemplate } from './outreachContract';
import type { EmailDraft, EmailPreview, EmailSendRequest, EmailSentResponse, Lead } from './outreachContract';
import { defined } from '../test/defined';

const lead: Lead = {
  id: 'l1',
  organization: 'Beth Shalom',
  type: 'ministry',
  contactName: 'Dana',
  email: 'dana@example.org',
  website: '',
  country: '',
  status: 'new',
  notes: 'Opener: Your Sukkot outreach caught my eye.',
  lastContactedAt: '',
  nextFollowUpAt: '',
  source: '',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const previewFor = (draft: EmailDraft, recentlyEmailedOn = ''): EmailPreview => ({
  to: 'dana@example.org',
  from: 'Test Sender <sender@example.test>',
  replyTo: 'replies@example.test',
  subject: draft.subject,
  text: `${draft.body}\n\nFOOTER-LINE\n`,
  html: '<p>HTML-COPY</p>',
  recentlyEmailedOn,
});

const sent = { activity: { id: 'a1' }, lead: { ...lead, status: 'contacted' } } as unknown as EmailSentResponse;

function setup(opts: { recent?: string; sendError?: unknown; previewError?: unknown } = {}) {
  const previewEmail = vi.fn(async (_id: string, draft: EmailDraft) => {
    if (opts.previewError) throw opts.previewError;
    return previewFor(draft, opts.recent ?? '');
  });
  const sendEmail = vi.fn<(id: string, req: EmailSendRequest) => Promise<EmailSentResponse>>(async () => {
    if (opts.sendError) throw opts.sendError;
    return sent;
  });
  const onSent = vi.fn();
  const onCancel = vi.fn();
  const onError = vi.fn();
  render(<EmailComposer lead={lead} client={{ previewEmail, sendEmail }} onSent={onSent} onCancel={onCancel} onError={onError} />);
  return { previewEmail, sendEmail, onSent, onCancel, onError };
}

const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const preview = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
  return screen.findByRole('button', { name: 'Send to dana@example.org' });
};

describe('EmailComposer', () => {
  it('starts on the ministry first email filled for the lead, and switching templates refills it', () => {
    setup();
    expect(field('Template').value).toBe('ministry_intro');
    expect(field('Subject').value).toBe(fillTemplate(EMAIL_TEMPLATES.ministry_intro.subject, lead));
    expect(field('Message').value).toBe(fillTemplate(EMAIL_TEMPLATES.ministry_intro.body, lead));
    expect(field('Message').value).toContain('Your Sukkot outreach caught my eye.');
    expect(field('Message').value).toContain('King David Consulting LLC');
    fireEvent.change(field('Template'), { target: { value: 'business_intro' } });
    expect(field('Subject').value).toBe('Senior Azure and AI engineering for Beth Shalom');
    fireEvent.change(field('Template'), { target: { value: 'follow_up' } });
    expect(field('Subject').value).toBe('Following up: King David Consulting LLC and Beth Shalom');
    fireEvent.change(field('Template'), { target: { value: 'blank' } });
    expect(field('Subject').value).toBe('');
    expect(field('Message').value).toBe('');
  });

  it('offers a template for every kind of outreach', () => {
    setup();
    const options = Array.from((field('Template') as unknown as HTMLSelectElement).options).map((o) => o.textContent);
    expect(options).toEqual([
      'Ministry: first email',
      'Business: first email',
      'Nonprofit: first email',
      'Partner firm: first email',
      'Follow-up',
      'Proposal',
      'Blank',
    ]);
  });

  it('opens on the follow-up once the lead has been contacted', () => {
    const contacted = { ...lead, status: 'contacted' as const };
    render(
      <EmailComposer
        lead={contacted}
        client={{ previewEmail: vi.fn(), sendEmail: vi.fn() }}
        onSent={vi.fn()}
        onCancel={vi.fn()}
        onError={vi.fn()}
      />,
    );
    expect(field('Template').value).toBe('follow_up');
  });

  it('asks for the proposal link on the proposal template until one is given', () => {
    setup();
    const hint = 'The proposal template points to the proposal, so add its link above.';
    expect(screen.queryByText(hint)).toBeNull();
    fireEvent.change(field('Template'), { target: { value: 'proposal' } });
    expect(screen.getByText(hint)).toBeInTheDocument();
    fireEvent.change(field('Proposal link (optional)'), { target: { value: 'https://example.com/p' } });
    expect(screen.queryByText(hint)).toBeNull();
  });

  it('shows field errors without calling the API', () => {
    const s = setup();
    fireEvent.change(field('Template'), { target: { value: 'blank' } });
    fireEvent.change(field('Proposal link (optional)'), { target: { value: 'http://example.com/p' } });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.getByText('Add a subject.')).toBeInTheDocument();
    expect(screen.getByText('Write the message.')).toBeInTheDocument();
    expect(screen.getByText('Use a link that starts with https://')).toBeInTheDocument();
    expect(field('Subject')).toHaveAttribute('aria-invalid', 'true');
    expect(s.previewEmail).not.toHaveBeenCalled();
  });

  it('previews the exact email and sends that draft once', async () => {
    const s = setup();
    fireEvent.change(field('Proposal link (optional)'), { target: { value: 'https://example.com/p' } });
    expect(screen.queryByRole('button', { name: /^Send to/ })).toBeNull();
    const send = await preview();
    const shown = screen.getByLabelText('Email preview');
    const frame = screen.getByTitle('Email as the recipient sees it');
    expect(frame).toHaveAttribute('srcdoc', '<p>HTML-COPY</p>');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(shown).toHaveTextContent('Test Sender <sender@example.test>');
    expect(shown).toHaveTextContent('dana@example.org');
    expect(shown).toHaveTextContent('replies@example.test');
    expect(shown).toHaveTextContent('FOOTER-LINE');
    fireEvent.click(send);
    await waitFor(() => expect(s.onSent).toHaveBeenCalledTimes(1));
    expect(s.onSent).toHaveBeenCalledWith(sent);
    expect(s.sendEmail).toHaveBeenCalledTimes(1);
    const [id, req] = defined(s.sendEmail.mock.calls[0]);
    expect(id).toBe('l1');
    expect(req).toEqual({ subject: field('Subject').value, body: field('Message').value, proposalUrl: 'https://example.com/p' });
    expect(req).not.toHaveProperty('confirmRecent');
  });

  it('clears the preview when any field changes', async () => {
    setup();
    await preview();
    fireEvent.change(field('Subject'), { target: { value: 'Changed' } });
    expect(screen.queryByLabelText('Email preview')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Send to/ })).toBeNull();
  });

  it('needs "Send anyway" for a lead emailed recently, then sends with confirmRecent', async () => {
    const s = setup({ recent: '2026-12-08' });
    const send = await preview();
    expect(screen.getByRole('alert')).toHaveTextContent('You already emailed this lead on 2026-12-08.');
    expect(send).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Send anyway'));
    expect(send).toBeEnabled();
    fireEvent.click(send);
    await waitFor(() => expect(s.onSent).toHaveBeenCalledTimes(1));
    expect(defined(s.sendEmail.mock.calls[0])[1]).toMatchObject({ confirmRecent: true });
  });

  it('shows the recent warning when the server answers 409', async () => {
    const s = setup({ sendError: new RecentlyEmailedError('2026-12-09') });
    fireEvent.click(await preview());
    expect(await screen.findByRole('alert')).toHaveTextContent('2026-12-09');
    expect(screen.getByRole('button', { name: 'Send to dana@example.org' })).toBeDisabled();
    expect(s.onSent).not.toHaveBeenCalled();
  });

  const errorCases: readonly (readonly [number, string, string])[] = [
    [422, 'do_not_contact', 'marked do not contact'],
    [422, 'no_email', 'has no email address'],
    [429, 'busy', 'The mail service is busy'],
    [502, 'send_failed', 'did not accept the email'],
    [503, 'email_not_configured', 'not set up on the site yet'],
  ];
  for (const [status, code, text] of errorCases) {
    it(`shows a message for ${status} ${code} and does not call onSent`, async () => {
      const s = setup({ sendError: new ApiError(status, code) });
      fireEvent.click(await preview());
      expect(await screen.findByText(new RegExp(text))).toBeInTheDocument();
      expect(s.onSent).not.toHaveBeenCalled();
      expect(s.onError).not.toHaveBeenCalled();
    });
  }

  it('cancels', () => {
    const s = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(s.onCancel).toHaveBeenCalledTimes(1);
  });
});
