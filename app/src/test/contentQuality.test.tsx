import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { CAPACITY_LINE, RESPONSE_PROMISE, STEWARDSHIP_RATE, offers } from '../content/offers';
import { capabilities } from '../content/capabilities';
import { outcomes } from '../content/proof';
import { CHALLENGE_ENDPOINT } from '../site/contactContract';
import { siteRoutes } from '../site/routes';
import { OPEN_SOURCE_REPOS } from '../content/openSource';
import { BUDGET_OPTIONS } from '../site/waitlistContract';
import { defined } from './defined';

// Site-wide content guards for the fde-positioning-overhaul goal. Every network call is mocked.

const BANNED_PHRASES = [
  'digital transformation',
  'unlock value',
  'holistic',
  'end-to-end solutions',
  'readiness journey',
  'cutting-edge',
  'best-in-class',
  'partner on your journey',
  'proven track record',
  'heavy technical noise',
];

const ROADMAP_PATH = '/ai-strategy-roadmap';
const FRAMEWORK_RE = /readiness stage|value driver|\bExploring\b|\bRealizing\b/i;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/;
const FROM_PRICE_RE = /from \$\d{1,3}(?:,\d{3})*(?!,?\d)(\/month)?/g; // spec regex, tightened so a trailing comma in prose is not captured
const ALLOWED_PRICES = new Set(offers.map((o) => o.startingPrice));
/**
 * Only the kdcllc org root, kdcllc/skills and the repos in capabilities.ts or openSource.ts (or sub-paths of them) may be linked on GitHub.
 * Matching is case-sensitive: capabilities.test.ts pins every repo url to https://github.com/kdcllc/<name>.
 */
const OSS_REPO_PATH_RE = /^\/kdcllc\/skills(?:\/|$)/;
const CITED_REPO_NAMES = new Set([...capabilities.flatMap((c) => c.repos.map((r) => r.name)), ...OPEN_SOURCE_REPOS.map((r) => r.name)]);
const isAllowedGithubPath = (pathname: string): boolean => {
  if (OSS_REPO_PATH_RE.test(pathname)) return true;
  if (pathname === '/kdcllc' || pathname === '/kdcllc/') return true;
  const [, org, repo] = pathname.split('/');
  return org === 'kdcllc' && repo !== undefined && CITED_REPO_NAMES.has(repo);
};

// ---- matcher helpers (also exercised directly by the true-positive tests) ----

export const findBannedPhrases = (text: string): string[] => {
  const lower = text.toLowerCase();
  return BANNED_PHRASES.filter((p) => lower.includes(p));
};

export const findFrameworkClutter = (text: string): string[] => text.match(new RegExp(FRAMEWORK_RE.source, 'gi')) ?? [];

export const findEmails = (text: string): string[] => text.match(new RegExp(EMAIL_RE.source, 'g')) ?? [];

/** Returns every price-like string that is not an exact offers.ts startingPrice. */
export const findUnknownPrices = (text: string): string[] => {
  const matches = text.match(FROM_PRICE_RE) ?? [];
  const unknown = matches.filter((m) => !ALLOWED_PRICES.has(m));
  const rest = text.replace(FROM_PRICE_RE, '');
  const stray = rest.match(/.{0,12}\$\d.{0,12}/g) ?? [];
  return [...unknown, ...stray];
};

/** True when the text uses "forward-deployed" without a plain-words explanation. */
export const hasUnexplainedForwardDeployed = (text: string): boolean =>
  /forward-deployed/i.test(text) && !/your repos|inside your/i.test(text);

const parseHref = (href: string): URL | null => {
  try {
    return new URL(href, 'https://kingdavidconsulting.com');
  } catch {
    return null;
  }
};

const isGithubHost = (hostname: string): boolean => hostname === 'github.com' || hostname.endsWith('.github.com');

/** Links to GitHub (by parsed hostname) other than the kdcllc org root and the cited kdcllc repos (and sub-paths). */
export const findForeignGithubLinks = (hrefs: string[]): string[] =>
  hrefs.filter((h) => {
    const url = parseHref(h);
    if (!url || !isGithubHost(url.hostname.toLowerCase())) return false;
    const allowed = url.protocol === 'https:' && url.hostname.toLowerCase() === 'github.com' && isAllowedGithubPath(url.pathname);
    return !allowed;
  });

// ---- rendering ----

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (String(url) === CHALLENGE_ENDPOINT) {
        return { ok: true, status: 200, json: async () => ({ question: 'What is 3 + 4?', token: 'tok-1' }) } as Response;
      }
      return new Response('[]');
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const mainText = (container: HTMLElement) => container.querySelector('main')?.textContent ?? '';

// Waitlist answer labels from the frozen contract ("Under $2.5k") are a visitor's choices,
// not our prices. Only those exact labels inside the waitlist form are set aside.
const FORM_ANSWER_LABELS = new Set<string>([...BUDGET_OPTIONS].map((o) => o.label));
const textWithoutFormAnswers = (root: HTMLElement) => {
  const copy = root.cloneNode(true) as HTMLElement;
  for (const label of copy.querySelectorAll('.waitlist-form label')) {
    if (FORM_ANSWER_LABELS.has(label.textContent ?? '')) label.remove();
  }
  return copy.textContent ?? '';
};

const paths = siteRoutes.map((r) => r.path);

describe('content quality: sanity', () => {
  it('covers all 19 indexable routes', () => {
    expect(paths).toHaveLength(19);
  });
});

describe.each(paths)('content quality guards at %s', (path) => {
  it(`[${path}] has exactly one h1`, () => {
    const { container } = renderAt(path);
    expect(container.querySelectorAll('h1'), `route ${path}`).toHaveLength(1);
  });

  it(`[${path}] has page content free of banned phrases`, () => {
    const { container } = renderAt(path);
    expect(mainText(container).length, `route ${path}: main is empty`).toBeGreaterThan(0);
    expect(findBannedPhrases(document.body.textContent ?? ''), `route ${path}`).toEqual([]);
  });

  it(`[${path}] keeps the readiness framework off pages other than the roadmap`, () => {
    const { container } = renderAt(path);
    const found = findFrameworkClutter(mainText(container));
    if (path === ROADMAP_PATH) {
      expect(found.length, `route ${path} should keep its framework`).toBeGreaterThan(0);
    } else {
      expect(found, `route ${path}`).toEqual([]);
    }
  });

  it(`[${path}] publishes no email address`, () => {
    const { container } = renderAt(path);
    expect(findEmails(document.body.textContent ?? ''), `route ${path} text`).toEqual([]);
    const mailto = [...container.querySelectorAll('a[href^="mailto:"]')].map((a) => a.getAttribute('href'));
    expect(mailto, `route ${path} mailto`).toEqual([]);
  });

  it(`[${path}] shows only offers.ts starting prices`, () => {
    renderAt(path);
    expect(findUnknownPrices(textWithoutFormAnswers(document.body)), `route ${path}`).toEqual([]);
  });

  it(`[${path}] links only to kdcllc org repos we cite on GitHub`, () => {
    const { container } = renderAt(path);
    const hrefs = [...container.querySelectorAll('a[href]')].map((a) => a.getAttribute('href') ?? '');
    expect(findForeignGithubLinks(hrefs), `route ${path}`).toEqual([]);
  });

  it(`[${path}] explains "forward-deployed" in plain words on the same page`, () => {
    const { container } = renderAt(path);
    expect(hasUnexplainedForwardDeployed(mainText(container)), `route ${path}: forward-deployed lacks plain-words explanation`).toBe(false);
  });
});

describe('content quality: registry and content consistency', () => {
  it.each(siteRoutes.map((r) => [r.path, r] as const))('route metadata for %s is free of banned phrases', (path, r) => {
    const meta = [r.title, r.description, 'ogDescription' in r ? (r.ogDescription ?? '') : ''].join(' | ');
    expect(findBannedPhrases(meta), `route ${path}`).toEqual([]);
  });

  it('keeps the readiness framework out of route metadata except the roadmap', () => {
    for (const r of siteRoutes.filter((x) => x.path !== ROADMAP_PATH)) {
      expect(findFrameworkClutter(`${r.title} ${r.description}`), `route ${r.path}`).toEqual([]);
    }
  });

  it('ships outcomes empty or every outcome with a non-empty result', () => {
    for (const o of outcomes) expect(o.result.trim().length, `outcome ${o.id}`).toBeGreaterThan(0);
  });

  it.each(['/', '/pricing', '/for-ministries'])('renders the stewardship rate on %s', (path) => {
    const { container } = renderAt(path);
    expect(mainText(container), `route ${path}`).toContain(STEWARDSHIP_RATE);
    // Pin the brief's literal wording so editing the constant cannot silently change the promise.
    expect(STEWARDSHIP_RATE).toBe('20% off every engagement for registered 501(c)(3) ministries and nonprofits.');
  });

  it('renders the response promise on /contact', () => {
    const { container } = renderAt('/contact');
    expect(mainText(container), 'route /contact').toContain(RESPONSE_PROMISE);
    expect(RESPONSE_PROMISE).toBe('We reply within one business day.');
  });

  it('states the capacity line on /about', () => {
    const { container } = renderAt('/about');
    expect(mainText(container), 'route /about').toContain(CAPACITY_LINE);
  });

  it.each(['/case-studies', '/projects', '/clients'])('%s redirects to /work', (path) => {
    const work = renderAt('/work');
    const workH1 = work.container.querySelector('h1')?.textContent;
    work.unmount();
    const { container } = renderAt(path);
    const h1s = container.querySelectorAll('h1');
    expect(h1s, `route ${path}`).toHaveLength(1);
    expect(workH1, '/work h1').toBeTruthy();
    expect(defined(h1s[0]).textContent, `route ${path}`).toBe(workH1);
  });
});

describe('content quality: matchers fire on bad fixtures (true positives)', () => {
  it('banned-phrase matcher flags each banned phrase, case-insensitively', () => {
    for (const phrase of BANNED_PHRASES) {
      expect(findBannedPhrases(`We deliver ${phrase.toUpperCase()} for you.`)).toEqual([phrase]);
    }
    expect(findBannedPhrases('Senior engineers who ship to production.')).toEqual([]);
  });

  it('framework matcher flags stage and driver language', () => {
    expect(findFrameworkClutter('Find your readiness stage')).toHaveLength(1);
    expect(findFrameworkClutter('Pick a value driver')).toHaveLength(1);
    expect(findFrameworkClutter('Stage: Exploring')).toHaveLength(1);
    expect(findFrameworkClutter('Stage: Realizing')).toHaveLength(1);
    expect(findFrameworkClutter('We are exploring options')).toHaveLength(1); // case-insensitive, as the spec regex is
    expect(findFrameworkClutter('Senior engineers ship production systems.')).toEqual([]);
  });

  it('email matcher flags an address and ignores plain text', () => {
    expect(findEmails('Write to hello@kingdavidconsulting.com today')).toEqual(['hello@kingdavidconsulting.com']);
    expect(findEmails('Use the contact form.')).toEqual([]);
  });

  it('price matcher flags an unknown from-price and a bare dollar amount', () => {
    expect(findUnknownPrices('from $9,999')).toEqual(['from $9,999']);
    expect(findUnknownPrices('Save $1,000 a month').length).toBeGreaterThan(0);
    expect(findUnknownPrices('from $4,500/month')).toEqual(['from $4,500/month']); // diagnostic price with wrong basis
    expect(findUnknownPrices('from $4,5000').length).toBeGreaterThan(0); // extra digit after a valid price
  });

  it('price matcher accepts every offers.ts starting price', () => {
    for (const o of offers) expect(findUnknownPrices(`Starts ${o.startingPrice}.`)).toEqual([]);
  });

  it('forward-deployed matcher flags unexplained use and accepts an explained one', () => {
    expect(hasUnexplainedForwardDeployed('We do forward-deployed engineering.')).toBe(true);
    expect(hasUnexplainedForwardDeployed('Forward-deployed: we work inside your repos.')).toBe(false);
    expect(hasUnexplainedForwardDeployed('We work in your repos.')).toBe(false);
  });

  it('github matcher accepts the org root and cited repos and flags the rest', () => {
    expect(
      findForeignGithubLinks([
        'https://github.com/kdcllc',
        'https://github.com/kdcllc/',
        'https://github.com/kdcllc/CronScheduler.AspNetCore',
        'https://github.com/kdcllc/Moedim.ACA.Sessions/tree/master',
      ]),
    ).toEqual([]);
    expect(
      findForeignGithubLinks([
        'https://github.com/kdcllc/CronScheduler.AspNetCore-evil',
        'http://github.com/kdcllc/Moedim.ACA.Sessions',
        'https://gist.github.com/kdcllc',
        'https://github.com/kdcllc/Moedim.Edgar',
        'https://github.com/kdcllc/Bet.AspNetCorex',
        'https://github.com/KDCLLC/Bet.AspNetCore',
      ]),
    ).toEqual([
      'https://github.com/kdcllc/CronScheduler.AspNetCore-evil',
      'http://github.com/kdcllc/Moedim.ACA.Sessions',
      'https://gist.github.com/kdcllc',
      'https://github.com/kdcllc/Moedim.Edgar',
      'https://github.com/kdcllc/Bet.AspNetCorex',
      'https://github.com/KDCLLC/Bet.AspNetCore',
    ]);
  });

  it('github matcher flags other repos and accepts kdcllc/skills', () => {
    expect(findForeignGithubLinks(['https://github.com/someone/else', 'https://github.com/kdcllc/other'])).toEqual([
      'https://github.com/someone/else',
      'https://github.com/kdcllc/other',
    ]);
    expect(findForeignGithubLinks(['https://github.com/kdcllc/skills', '/pricing', 'https://example.com'])).toEqual([]);
    expect(findForeignGithubLinks(['https://github.com/kdcllc/skills/tree/main', 'https://GitHub.com/kdcllc/skills#readme'])).toEqual([]);
    expect(
      findForeignGithubLinks([
        'https://github.com/kdcllc/skills-evil',
        'http://github.com/kdcllc/skills',
        'https://gist.github.com/kdcllc/skills',
      ]),
    ).toEqual(['https://github.com/kdcllc/skills-evil', 'http://github.com/kdcllc/skills', 'https://gist.github.com/kdcllc/skills']);
  });

  it('sets aside only the exact answer labels inside the waitlist form', () => {
    const { container } = render(
      <main>
        <p>Under $2.5k</p>
        <form className="waitlist-form">
          <label>Under $2.5k</label>
          <label>Not sure</label>
          <label>Only $9 today</label>
        </form>
      </main>,
    );
    expect(textWithoutFormAnswers(container)).toBe('Under $2.5kOnly $9 today');
  });

  it('renders a bad fixture through the DOM text path and flags it', () => {
    const { container } = render(
      <main>
        <h1>Title</h1>
        <p>Our cutting-edge Readiness Stage plan, from $1,234, mail a@b.co, https://github.com/foo/bar</p>
        <a href="https://github.com/foo/bar">x</a>
      </main>,
    );
    const text = mainText(container);
    expect(findBannedPhrases(text)).toEqual(['cutting-edge']);
    expect(findFrameworkClutter(text)).toHaveLength(1);
    expect(findUnknownPrices(text)).toEqual(['from $1,234']);
    expect(findEmails(text)).toEqual(['a@b.co']);
    expect(findForeignGithubLinks([...container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? ''))).toEqual([
      'https://github.com/foo/bar',
    ]);
  });
});
