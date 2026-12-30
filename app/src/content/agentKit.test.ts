import { describe, expect, it } from 'vitest';
import * as agentKit from './agentKit';
import * as company from './company';
import * as privacy from './privacy';

const { AGENT_KIT_HERO, AGENT_KIT_OFFERS, AGENT_KIT_PROOF } = agentKit;
const { POSTAL_ADDRESS } = company;
const { PRIVACY_SECTIONS } = privacy;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/;

const privacyText = PRIVACY_SECTIONS.flatMap((s) => [s.heading, ...s.paragraphs]).join('\n');

describe('agent kit copy', () => {
  it('states the three proof points verbatim', () => {
    expect(AGENT_KIT_PROOF).toEqual([
      '21M+ NuGet downloads',
      'fin-app: 45 signed releases in 3 weeks',
      'Works with Claude Code, Cursor, Copilot and Codex',
    ]);
  });

  it('has three offers with pricing shared on the call', () => {
    expect(AGENT_KIT_OFFERS).toHaveLength(3);
    for (const offer of AGENT_KIT_OFFERS) expect(offer.price, offer.title).toBe('Pricing shared on the call');
  });

  it('starts every offer outcome with a capital letter', () => {
    expect(AGENT_KIT_OFFERS.length).toBeGreaterThan(0);
    for (const offer of AGENT_KIT_OFFERS) expect(offer.outcome, offer.title).toMatch(/^[A-Z]/);
  });

  it('publishes no price figure', () => {
    expect(JSON.stringify(AGENT_KIT_OFFERS)).not.toContain('$');
  });

  it('uses the plan headline verbatim', () => {
    expect(AGENT_KIT_HERO.headline).toBe('Adopt agent-kit to ship features with AI agents your team trusts.');
  });
});

describe('privacy notice', () => {
  it('states retention, the contact form and the postal address', () => {
    expect(privacyText).toContain('24 months');
    expect(privacyText).toContain('contact form');
    expect(privacyText).toContain(POSTAL_ADDRESS);
  });

  it('stays generic across forms', () => {
    const lower = privacyText.toLowerCase();
    expect(lower.length).toBeGreaterThan(0);
    expect(lower.split('waitlist').length - 1).toBeLessThanOrEqual(1);
    for (const term of ['utm_source', 'budget', 'start date', 'topic']) expect(lower, term).not.toContain(term);
  });
});

describe('no public email address', () => {
  it('keeps email addresses out of the copy modules', () => {
    for (const [name, mod] of Object.entries({ agentKit, privacy })) {
      const text = JSON.stringify(Object.values(mod));
      expect(text.length, name).toBeGreaterThan(2);
      expect(text, name).not.toMatch(EMAIL_RE);
    }
    expect(Object.values(company).length).toBeGreaterThan(0);
    expect(Object.values(company).join(' ')).not.toContain('@');
    expect(Object.keys(company).filter((key) => /email/i.test(key))).toEqual([]);
  });
});
