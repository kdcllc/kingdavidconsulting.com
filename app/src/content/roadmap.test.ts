import { siteRoutes } from '../site/routes';
import { faqsByPath } from './faqs';
import { getOffer, STEWARDSHIP_RATE } from './offers';
import { driversForPath, readinessStages, ROADMAP_SOURCE, stagesForPath, valueDrivers } from './roadmap';
import { defined } from '../test/defined';

const routePaths = new Set(siteRoutes.map((route) => route.path));
const DOLLAR_AMOUNT = /\$\d(?:[\d,]*\d)?(?:\/month)?/g;

describe('roadmap content', () => {
  it('lists the five readiness stages in order', () => {
    expect(readinessStages.map((stage) => stage.name)).toEqual(['Exploring', 'Planning', 'Implementing', 'Scaling', 'Realizing']);
    for (const stage of readinessStages) {
      expect(stage.signals.length).toBeGreaterThanOrEqual(2);
      expect(stage.signals.length).toBeLessThanOrEqual(4);
      expect(stage.howWeHelp.length).toBeGreaterThan(0);
    }
  });

  it('lists the five value drivers', () => {
    expect(valueDrivers.map((driver) => driver.name)).toEqual([
      'Business strategy',
      'Technology and data strategy',
      'AI strategy and experience',
      'Organization and culture',
      'AI governance and security',
    ]);
  });

  it('only references paths that exist in siteRoutes', () => {
    for (const item of [...readinessStages, ...valueDrivers]) {
      expect(item.relatedServicePaths.length).toBeGreaterThan(0);
      for (const path of item.relatedServicePaths) expect(routePaths.has(path)).toBe(true);
    }
  });

  it('maps every service route to at least one stage and one driver', () => {
    for (const route of siteRoutes.filter((r) => r.kind === 'service')) {
      expect(stagesForPath(route.path).length).toBeGreaterThan(0);
      expect(driversForPath(route.path).length).toBeGreaterThan(0);
    }
  });

  it('cites Microsoft as the source and only uses an https Microsoft url or null', () => {
    expect(ROADMAP_SOURCE.publisher).toBe('Microsoft');
    expect(ROADMAP_SOURCE.title).toContain('AI Strategy Roadmap');
    if (ROADMAP_SOURCE.url !== null) expect(new URL(ROADMAP_SOURCE.url).protocol).toBe('https:');
  });
});

describe('faqsByPath', () => {
  const required = [
    '/',
    '/services',
    '/pricing',
    '/work',
    '/ai-strategy-roadmap',
    '/contact',
    ...siteRoutes.filter((r) => r.kind === 'service').map((r) => r.path),
  ];

  it.each(required)('has answer-ready FAQs for %s', (path) => {
    const faqs = defined(faqsByPath[path]);
    expect(faqs).toBeDefined();
    expect(faqs.length).toBeGreaterThanOrEqual(3);
    expect(faqs.length).toBeLessThanOrEqual(6);
    for (const faq of faqs) {
      expect(faq.question.trim().endsWith('?')).toBe(true);
      expect(faq.answer.trim().length).toBeGreaterThan(0);
    }
  });

  it.each(['/', '/services', '/ai-strategy-roadmap', '/contact'])('keeps %s answers to 1-3 sentences', (path) => {
    for (const faq of defined(faqsByPath[path])) {
      const sentences = faq.answer.split(/(?<=[.!?])\s+/).filter(Boolean);
      expect(sentences.length).toBeGreaterThanOrEqual(1);
      expect(sentences.length).toBeLessThanOrEqual(3);
    }
  });
});

describe('new FAQ answers name an audience and a next step', () => {
  const audiencePattern = /\b(leaders?|teams?|organi[sz]ations?|nonprofits?|ministr(?:y|ies))\b/i;
  const nextStepPattern = /\b(?:contact form|send us a message|self-check|pricing page|Diagnostic Sprint)\b/i;

  it.each(['/', '/services', '/pricing', '/work', '/ai-strategy-roadmap', '/contact'])('%s answers include both', (path) => {
    for (const faq of defined(faqsByPath[path])) {
      expect(faq.answer).toMatch(audiencePattern);
      expect(faq.answer).toMatch(nextStepPattern);
    }
  });
});

describe('FAQ copy rules', () => {
  const allPaths = Object.keys(faqsByPath);

  it('covers exactly the 14 expected paths with no removed paths', () => {
    expect(allPaths.sort()).toEqual(
      [
        '/',
        '/services',
        '/pricing',
        '/work',
        '/ai-strategy-roadmap',
        '/contact',
        '/forward-deployed-engineer',
        '/for-microsoft-partners',
        ...siteRoutes.filter((r) => r.kind === 'service').map((r) => r.path),
      ].sort(),
    );
    for (const path of allPaths) expect(routePaths.has(path)).toBe(true);
  });

  it('keeps readiness-stage and value-driver wording on /ai-strategy-roadmap only', () => {
    for (const [path, faqs] of Object.entries(faqsByPath)) {
      if (path === '/ai-strategy-roadmap') continue;
      for (const faq of faqs) {
        expect(`${faq.question} ${faq.answer}`).not.toMatch(/readiness stage|value driver/i);
      }
    }
  });

  it('contains no banned phrases', () => {
    const banned =
      /digital transformation|unlock value|holistic|end-to-end solutions|readiness journey|cutting-edge|best-in-class|partner on your journey|proven track record|heavy technical noise/i;
    for (const faqs of Object.values(faqsByPath)) {
      for (const faq of faqs) {
        const text = `${faq.question} ${faq.answer}`;
        expect(text).not.toMatch(banned);
      }
    }
  });

  it('templates the offers.ts starting prices where required', () => {
    const home = defined(faqsByPath['/'])
      .map((f) => f.answer)
      .join(' ');
    expect(home).toContain(getOffer('diagnostic-sprint').startingPrice);
    expect(home).toContain(getOffer('production-pilot').startingPrice);
    expect(home).toContain(STEWARDSHIP_RATE);
    const pricing = defined(faqsByPath['/pricing'])
      .map((f) => f.answer)
      .join(' ');
    expect(pricing).toContain(getOffer('azure-cost-review').startingPrice);
    expect(pricing).toContain(getOffer('embedded-engineer').startingPrice);
    expect(pricing).toContain(STEWARDSHIP_RATE);
  });

  it('matches single-digit and grouped dollar amounts', () => {
    expect('$5, $12,000/month and $3,500.'.match(DOLLAR_AMOUNT)).toEqual(['$5', '$12,000/month', '$3,500']);
  });

  it('words the retainer terms as one readable sentence with offer values', () => {
    const answer = defined(faqsByPath['/pricing']).find((f) => f.question === 'How do retainers end?')?.answer;
    const embedded = getOffer('embedded-engineer');
    const advisory = getOffer('advisory');
    expect(answer).toContain(
      `The Embedded Engineer is ${embedded.startingPrice} (${embedded.duration}), and Advisory is ${advisory.startingPrice}, billed ${advisory.duration.toLowerCase()}.`,
    );
  });

  it('promises only the contact page next steps after a reply', () => {
    const answer = defined(faqsByPath['/contact']).find((f) => f.question === 'What happens after we reply?')?.answer;
    expect(answer).toBe(
      'We reply within one business day. Teams then have a short call with us to confirm fit and scope, followed by a written proposal with scope and price for the entry offer. Send us a message through the contact form to start.',
    );
  });

  it('only prints dollar amounts that exist in offers.ts', () => {
    const known = new Set(
      ['diagnostic-sprint', 'copilot-readiness', 'azure-cost-review', 'production-pilot', 'embedded-engineer', 'advisory'].map((id) =>
        getOffer(id as Parameters<typeof getOffer>[0]).startingPrice.replace(/^from /, ''),
      ),
    );
    for (const faqs of Object.values(faqsByPath)) {
      for (const faq of faqs) {
        for (const match of faq.answer.matchAll(DOLLAR_AMOUNT)) expect(known.has(match[0])).toBe(true);
      }
    }
  });

  it('states the one-business-day reply and the 30-day retainer notice', () => {
    expect(
      defined(faqsByPath['/contact'])
        .map((f) => f.answer)
        .join(' '),
    ).toMatch(/within one business day/i);
    expect(
      defined(faqsByPath['/pricing'])
        .map((f) => f.answer)
        .join(' '),
    ).toMatch(/30 days' notice/);
  });
});
