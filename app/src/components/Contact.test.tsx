import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { BOOKINGS_URL } from '../site/contact';

const URL_SET = BOOKINGS_URL as string;

describe('Contact with Bookings URL', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doUnmock('../site/contact');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('embed renders iframe, new-tab link, email and phone without calling fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { default: Contact } = await import('./Contact');
    const { container } = render(<Contact embed />);

    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe).toHaveAttribute('src', URL_SET);
    expect(iframe).toHaveAttribute('title', 'Book a call with King David Consulting');

    const link = screen.getByRole('link', { name: 'Open booking page in a new tab' });
    expect(link).toHaveAttribute('href', URL_SET);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');

    expect(screen.getByRole('link', { name: 'info@kingdavidconsulting.com' })).toHaveAttribute(
      'href',
      'mailto:info@kingdavidconsulting.com',
    );
    expect(document.querySelector('a[href="tel:+18449005325"]')).not.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('default (inline) never renders an iframe but shows booking link, email and phone', async () => {
    const { default: Contact } = await import('./Contact');
    const { container } = render(<Contact />);

    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('link', { name: 'Book a call' })).toHaveAttribute('href', URL_SET);
    expect(container.querySelector('a[href="mailto:info@kingdavidconsulting.com"]')).not.toBeNull();
    expect(container.querySelector('a[href="tel:+18449005325"]')).not.toBeNull();
    expect(container.querySelector('#contact')).not.toBeNull();
  });
});

describe('Contact without a Bookings URL', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doMock('../site/contact', () => ({
      BOOKINGS_URL: null,
      CONTACT_EMAIL: 'info@kingdavidconsulting.com',
      CONTACT_PHONE: '+1 (844) 900-KDCLLC',
      CONTACT_PHONE_TEL: '+18449005325',
    }));
  });

  afterEach(() => {
    vi.doUnmock('../site/contact');
  });

  it('embed renders no iframe and the CTA is a mailto link', async () => {
    const { default: Contact } = await import('./Contact');
    const { container } = render(<Contact embed />);

    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('a[href="mailto:info@kingdavidconsulting.com"]')).not.toBeNull();
    expect(container.querySelector('a[href="tel:+18449005325"]')).not.toBeNull();
  });

  it('BookingCta falls back to Email us', async () => {
    const { default: BookingCta } = await import('./BookingCta');
    render(<BookingCta />);
    expect(screen.getByRole('link', { name: 'Email us' })).toHaveAttribute(
      'href',
      'mailto:info@kingdavidconsulting.com',
    );
  });
});
