import { vi } from 'vitest';
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_TEL, isAllowedBookingsUrl } from './contact';

describe('isAllowedBookingsUrl', () => {
  it.each([
    'https://bookings.cloud.microsoft/book/x@y.com/',
    'https://outlook.office.com/book/x/',
    'https://outlook.office365.com/book/x/',
  ])('accepts %s', (url) => {
    expect(isAllowedBookingsUrl(url)).toBe(true);
  });

  it.each([
    ['http scheme', 'http://bookings.cloud.microsoft/book/x/'],
    ['other host', 'https://example.com/book/x/'],
    ['lookalike suffix host', 'https://bookings.cloud.microsoft.evil.com/x'],
    ['lookalike subdomain', 'https://evil.bookings.cloud.microsoft/x'],
    ['credentials trick', 'https://bookings.cloud.microsoft@evil.com/x'],
    ['javascript scheme', 'javascript:alert(1)'],
    ['malformed', 'not a url'],
    ['empty', ''],
    ['relative path', '/book/x'],
  ])('rejects %s', (_label, url) => {
    expect(isAllowedBookingsUrl(url)).toBe(false);
  });
});

describe('contact constants', () => {
  it('exposes the contact email, display phone and tel digits', () => {
    expect(CONTACT_EMAIL).toBe('info@kingdavidconsulting.com');
    expect(CONTACT_PHONE).toBe('+1 (844) 900-KDCLLC');
    expect(CONTACT_PHONE_TEL).toBe('+18449005325');
  });
});

describe('BOOKINGS_URL resolution', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const load = async () => {
    vi.resetModules();
    return (await import('./contact')).BOOKINGS_URL;
  };

  it('uses a valid VITE_BOOKINGS_URL override (trimmed)', async () => {
    vi.stubEnv('VITE_BOOKINGS_URL', '  https://outlook.office.com/book/custom/  ');
    expect(await load()).toBe('https://outlook.office.com/book/custom/');
  });

  it('is null when the configured URL is not allowed', async () => {
    vi.stubEnv('VITE_BOOKINGS_URL', 'https://evil.example/book');
    expect(await load()).toBeNull();
  });

  it('falls back to the default Microsoft Bookings page when unset or blank', async () => {
    vi.stubEnv('VITE_BOOKINGS_URL', '   ');
    expect(await load()).toBe('https://bookings.cloud.microsoft/book/karpov@kingdavidconsulting.com/');
  });
});
