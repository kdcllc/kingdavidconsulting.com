import { describe, expect, it } from 'vitest';
import { ENGAGEMENT_TERMS, RESPONSE_PROMISE, CAPACITY_LINE, STEWARDSHIP_RATE, getOffer, offers } from './offers';

describe('offers', () => {
  it('has the six offers with the confirmed prices and durations, in order', () => {
    expect(offers.map((o) => [o.id, o.startingPrice, o.duration])).toEqual([
      ['diagnostic-sprint', 'from $4,500', '2 weeks'],
      ['copilot-readiness', 'from $5,000', 'Fixed scope'],
      ['azure-cost-review', 'from $3,500', 'Fixed scope; fee credited toward follow-on work'],
      ['production-pilot', 'from $15,000', '4–6 weeks'],
      ['embedded-engineer', 'from $12,000/month', '2 days a week, 3-month minimum'],
      ['advisory', 'from $3,000/month', 'Monthly'],
    ]);
    expect(offers.map((o) => o.name)).toEqual([
      'Diagnostic Sprint',
      'Copilot Readiness Review',
      'Azure Cost Review',
      'Production Pilot',
      'Embedded Engineer',
      'Advisory',
    ]);
  });

  it('has unique ids and complete content for every offer', () => {
    expect(new Set(offers.map((o) => o.id)).size).toBe(offers.length);
    for (const o of offers) {
      expect(o.deliverables.length, o.id).toBeGreaterThan(0);
      for (const text of [o.summary, o.priceDrivers, o.forWho]) expect(text.length, o.id).toBeGreaterThan(0);
    }
  });

  it('getOffer returns the matching offer', () => {
    for (const o of offers) expect(getOffer(o.id)).toBe(o);
  });

  it('states the stewardship rate, terms, response promise and capacity line', () => {
    expect(STEWARDSHIP_RATE).toContain('20%');
    expect(STEWARDSHIP_RATE).toContain('501(c)(3)');
    expect(ENGAGEMENT_TERMS.map((t) => t.id)).toEqual(['ownership', 'exit', 'handover', 'vendor-neutral']);
    expect(ENGAGEMENT_TERMS.find((t) => t.id === 'exit')?.title).toBe("Exit with 30 days' notice");
    expect(RESPONSE_PROMISE).toBe('We reply within one business day.');
    expect(CAPACITY_LINE).toBe(
      'We take a small number of engagements at a time, so the engineers you meet are the engineers who build.',
    );
  });
});
