export const CONTACT_EMAIL = 'info@kingdavidconsulting.com';
export const CONTACT_PHONE = '+1 (844) 900-KDCLLC';
// Vanity local part 900-KDCLLC: first 7 digits 900-KDCL -> 900-5325.
export const CONTACT_PHONE_TEL = '+18449005325';

const ALLOWED_BOOKINGS_HOSTS = ['bookings.cloud.microsoft', 'outlook.office.com', 'outlook.office365.com'];

export const isAllowedBookingsUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && ALLOWED_BOOKINGS_HOSTS.includes(parsed.hostname);
  } catch {
    return false;
  }
};

const DEFAULT_BOOKINGS_URL = 'https://bookings.cloud.microsoft/book/karpov@kingdavidconsulting.com/';

const configured = (import.meta.env?.VITE_BOOKINGS_URL as string | undefined)?.trim();
const candidate = configured ? configured : DEFAULT_BOOKINGS_URL;

export const BOOKINGS_URL: string | null = isAllowedBookingsUrl(candidate) ? candidate : null;
