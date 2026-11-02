import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { BOOKINGS_URL } from '../site/contact';
import BookingCta from './BookingCta';

describe('BookingCta', () => {
  it('links to the configured Bookings URL in a new tab with safe rel', () => {
    render(<BookingCta />);
    const link = screen.getByRole('link', { name: 'Book a call' });
    expect(link).toHaveAttribute('href', BOOKINGS_URL as string);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveClass('cta-button');
  });

  it('honours custom label, secondary variant and extra className', () => {
    render(<BookingCta label="Schedule" variant="secondary" className="extra" />);
    const link = screen.getByRole('link', { name: 'Schedule' });
    expect(link).toHaveClass('secondary-button', 'extra');
    expect(link).not.toHaveClass('cta-button');
  });

  it('falls back to a mailto link when no Bookings URL is available', async () => {
    vi.resetModules();
    vi.doMock('../site/contact', () => ({ BOOKINGS_URL: null, CONTACT_EMAIL: 'inquiries@kingdavidconsulting.com' }));
    const { default: Fallback } = await import('./BookingCta');
    render(<Fallback label="Ignored" />);
    const link = screen.getByRole('link', { name: 'Email us' });
    expect(link).toHaveAttribute('href', 'mailto:inquiries@kingdavidconsulting.com');
    expect(link).not.toHaveAttribute('target');
    vi.doUnmock('../site/contact');
  });
});
