// Small helpers shared by the admin components.
import { DEFAULT_LEAD_STATUS, DEFAULT_LEAD_TYPE } from './outreachContract';
import type { Lead, LeadInput } from './outreachContract';

/** Today's local date as YYYY-MM-DD. */
export function todayLocal(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * A mailto: link that opens a draft in the owner's own mail app, or null when the lead has
 * no email or must not be contacted. Sending from the admin itself goes through EmailComposer.
 */
export function mailtoHref(lead: Pick<Lead, 'email' | 'status' | 'organization'>): string | null {
  const email = lead.email.trim();
  if (!email || lead.status === 'do_not_contact') return null;
  const to = encodeURIComponent(email).replace(/%40/g, '@');
  const subject = encodeURIComponent(`King David Consulting LLC and ${lead.organization}`);
  return `mailto:${to}?subject=${subject}`;
}

const GENERIC_ERROR_TEXT: Record<string, string> = {
  required: 'This field is required.',
  too_long: 'This is too long.',
  invalid: 'Please check this value.',
  too_large: 'This row is too large to import.',
};

const FIELD_ERROR_TEXT: Record<string, Record<string, string>> = {
  organization: { required: 'Organization is required.' },
  email: { invalid: 'Enter a valid email address.' },
  website: { invalid: 'Enter a web address such as example.org.' },
  type: { invalid: 'Unknown type.' },
  status: { invalid: 'Unknown status.' },
  lastContactedAt: { invalid: 'Use a date such as 2026-12-31.' },
  nextFollowUpAt: { invalid: 'Use a date such as 2026-12-31.' },
  date: { invalid: 'Use a date such as 2026-12-31.', required: 'Pick a date.' },
  kind: { required: 'Pick a kind.', invalid: 'Unknown kind.' },
  subject: { required: 'Add a subject.', invalid: 'Keep the subject on one line.' },
  body: { required: 'Write the message.' },
  proposalUrl: { invalid: 'Use a link that starts with https://' },
};

/** Human text for a field error code. */
export function errorText(field: string, code: string): string {
  return FIELD_ERROR_TEXT[field]?.[code] ?? GENERIC_ERROR_TEXT[code] ?? 'Please check this value.';
}

/** Field labels used in import error lists. */
export const FIELD_LABELS: Record<keyof LeadInput | 'form', string> = {
  organization: 'Organization',
  type: 'Type',
  contactName: 'Contact name',
  email: 'Email',
  website: 'Website',
  country: 'Country',
  status: 'Status',
  notes: 'Notes',
  lastContactedAt: 'Last contacted',
  nextFollowUpAt: 'Next follow-up',
  source: 'Source',
  form: 'Row',
};

/** An empty lead form. */
export function emptyLeadInput(): LeadInput {
  return {
    organization: '',
    type: DEFAULT_LEAD_TYPE,
    contactName: '',
    email: '',
    website: '',
    country: '',
    status: DEFAULT_LEAD_STATUS,
    notes: '',
    lastContactedAt: '',
    nextFollowUpAt: '',
    source: '',
  };
}

/** The editable fields of a lead. */
export function leadToInput(lead: Lead): LeadInput {
  return {
    organization: lead.organization,
    type: lead.type,
    contactName: lead.contactName,
    email: lead.email,
    website: lead.website,
    country: lead.country,
    status: lead.status,
    notes: lead.notes,
    lastContactedAt: lead.lastContactedAt,
    nextFollowUpAt: lead.nextFollowUpAt,
    source: lead.source,
  };
}
