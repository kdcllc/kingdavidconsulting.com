import { siteRoutes } from '../site/routes';
import { faqsByPath } from './faqs';
import { driversForPath, readinessStages, ROADMAP_SOURCE, stagesForPath, valueDrivers } from './roadmap';

const routePaths = new Set(siteRoutes.map((route) => route.path));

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
  const required = ['/', '/services', '/ai-strategy-roadmap', '/contact', ...siteRoutes.filter((r) => r.kind === 'service').map((r) => r.path)];

  it.each(required)('has answer-ready FAQs for %s', (path) => {
    const faqs = faqsByPath[path];
    expect(faqs).toBeDefined();
    expect(faqs.length).toBeGreaterThanOrEqual(3);
    expect(faqs.length).toBeLessThanOrEqual(6);
    for (const faq of faqs) {
      expect(faq.question.trim().endsWith('?')).toBe(true);
      expect(faq.answer.trim().length).toBeGreaterThan(0);
    }
  });

  it.each(['/', '/services', '/ai-strategy-roadmap', '/contact'])('keeps %s answers to 1-3 sentences', (path) => {
    for (const faq of faqsByPath[path]) {
      const sentences = faq.answer.split(/(?<=[.!?])\s+/).filter(Boolean);
      expect(sentences.length).toBeGreaterThanOrEqual(1);
      expect(sentences.length).toBeLessThanOrEqual(3);
    }
  });
});

describe('new FAQ answers name an audience and a next step', () => {
  const audiencePattern = /\b(leaders?|teams?|organi[sz]ations?|nonprofits?|ministr(?:y|ies))\b/i;
  const nextStepPattern = /\b(?:book(?:ing)? a (?:strategy )?(?:call|time)\b|a (?:short |scoping |strategy )?call|email inquiries@kingdavidconsulting\.com|send a note to info@kingdavidconsulting\.com|self-check|phone number|contact form|send us a message|email)\b/i;

  it.each(['/', '/services', '/ai-strategy-roadmap', '/contact'])('%s answers include both', (path) => {
    for (const faq of faqsByPath[path]) {
      expect(faq.answer).toMatch(audiencePattern);
      expect(faq.answer).toMatch(nextStepPattern);
    }
  });
});
