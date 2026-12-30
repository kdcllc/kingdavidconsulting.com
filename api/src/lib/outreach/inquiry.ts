// Records a sent contact-form inquiry in the outreach admin. SDK-free; never logs.
import { normalizeEmail, type ContactInput } from '../../shared/contract.js';
import { ACTIVITY_LIMITS, LEAD_LIMITS, validateLead, type Lead } from '../../shared/outreach.js';
import { formatAttribution } from '../mailer.js';
import type { OutreachStore } from './store.js';

export type InquiryOutcome = 'created' | 'matched' | 'skipped';

const SOURCE = 'contact form';

/** Cuts to at most `max` UTF-16 code units, never leaving half of a surrogate pair at the end. */
function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max).replace(/[\uD800-\uDBFF]$/, '');
}

/** `contact form`, plus where the visitor came from when known. */
function leadSource(input: ContactInput): string {
  const from = formatAttribution(input.attribution);
  return from ? truncate(`${SOURCE} \u00b7 ${from}`, LEAD_LIMITS.source) : SOURCE;
}

/** The inquiry note. A long message is cut, not the attribution suffix. */
function noteSummary(input: ContactInput): string {
  const from = formatAttribution(input.attribution);
  const via = from ? ` [via ${from}]` : '';
  return truncate(`Contact form (${input.topic}): ${input.message}`, ACTIVITY_LIMITS.summary - via.length) + via;
}

/** A new lead for an unknown sender, checked by the same validation as the admin's own leads. */
async function createInquiryLead(store: OutreachStore, input: ContactInput, email: string, nowIso: string): Promise<Lead> {
  const v = validateLead({
    organization: input.company?.trim() || email.split('@')[1] || input.name,
    contactName: input.name,
    email,
    source: leadSource(input),
    status: 'new',
  });
  if (!v.ok) throw new Error('invalid lead');
  return store.createLead(v.value, nowIso);
}

/** Adds the inquiry as a note to the lead with the sender's email, creating the lead when there is none. */
export async function recordInquiry(store: OutreachStore, input: ContactInput, nowIso: string): Promise<InquiryOutcome> {
  // Privacy requests are not sales contacts: keep them out of the outreach data.
  if (input.topic === 'privacy') return 'skipped';
  const email = normalizeEmail(input.email);
  const match = (await store.listLeads()).find((l) => normalizeEmail(l.email) === email);
  const lead = match ?? (await createInquiryLead(store, input, email, nowIso));
  const summary = noteSummary(input);
  await store.addActivity(lead.id, { kind: 'note', date: nowIso.slice(0, 10), summary }, nowIso);
  return match ? 'matched' : 'created';
}
