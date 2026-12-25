import { describe, expect, it } from 'vitest';
import type { WaitlistEntry } from '../../shared/waitlist.js';
import { confirmationMessage, ownerAlertMessage } from './emails.js';

const entry: WaitlistEntry = {
  id: 'i',
  name: '<script>x</script>',
  email: 'ada@example.com',
  orgType: 'ministry',
  agentStage: 'experimenting',
  tools: ['claude_code', 'azure'],
  help: 'workshop',
  goal: '<script>goal</script>',
  start: 'later',
  budget: 'not_sure',
  source: { ref: 'blog', utmSource: 'src1', utmCampaign: 'camp1' },
  score: 4,
  tier: 'warm',
  tags: ['ministry'],
  status: 'new',
  outcome: '',
  notes: '',
  consentAt: 'T',
  createdAt: 'T',
  updatedAt: 'T',
  submissions: 3,
  promotedLeadId: '',
};
const confirm = (e = entry) =>
  confirmationMessage({ from: 'f@x.test', replyTo: 'r@x.test', postalAddress: 'PO 1', siteOrigin: 'https://s.test/', entry: e });
const alert = (e = entry, existed = false) => ownerAlertMessage({ from: 'f@x.test', to: 'o@x.test', entry: e, existed });

describe('waitlist emails', () => {
  it('builds the confirmation', () => {
    const m = confirm();
    expect(m.senderAddress).toBe('f@x.test');
    expect(m.recipients.to).toEqual([{ address: entry.email }]);
    expect(m.replyTo).toEqual([{ address: 'r@x.test' }]);
    expect(m.content.subject).toBe('You’re on the Agent Kit waitlist');
    for (const body of [m.content.plainText, m.content.html]) {
      expect(body).toContain('We review every entry within 2 business days.');
      expect(body).toContain('https://github.com/kdcllc/skills');
      expect(body).toContain('https://s.test/privacy');
      expect(body).toContain('PO 1');
      expect(body).not.toContain('script>x');
    }
  });

  it('builds the owner alert with every answer by label', () => {
    const m = alert();
    expect(m.recipients.to).toEqual([{ address: 'o@x.test' }]);
    expect(m.replyTo).toEqual([{ address: entry.email }]);
    expect(m.content.subject).toBe('[waitlist] WARM 4 · Ministry or nonprofit: <script>x</script>');
    for (const text of [
      ': 4',
      'Tier: warm',
      'Tags: ministry',
      'Ministry or nonprofit',
      'Individuals experimenting',
      'Claude Code, Azure',
      'Workshop or training',
      '<script>goal</script>',
      'Later',
      'Not sure',
      'ref: Blog',
      'utm_source: src1',
      'utm_campaign: camp1',
      'Submissions: 3',
    ]) {
      expect(m.content.plainText).toContain(text);
    }
  });

  it('escapes HTML in the owner alert and keeps visitor markup out of the confirmation', () => {
    for (const html of [confirm().content.html, alert().content.html]) {
      expect(html).not.toContain('<script>');
    }
    expect(alert().content.html).toContain('&lt;script&gt;x');
    expect(alert().content.html).toContain('&lt;script&gt;goal');
  });

  it('strips newlines from subjects and prefixes updates', () => {
    const m = alert({ ...entry, name: 'A\r\nBcc: z' }, true);
    expect(m.content.subject).toBe('Updated: [waitlist] WARM 4 · Ministry or nonprofit: A Bcc: z');
  });
});
