import { render, screen } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { AI_STACK_LINE, OPERATING_RULES_HEADING, POSITIONING_LINE, languages, operatingRules } from '../content/stack';
import { CHALLENGE_ENDPOINT } from '../site/contactContract';
import { jsonLdForRoute } from '../site/jsonLd';
import { siteRoutes } from '../site/routes';

// Site-wide guards for the polyglot-positioning goal: retired .NET-only phrases stay out,
// and the stack / AI / operating-rule content stays on the right pages. Every network call is mocked.

const RETIRED_PHRASES = [
  'Azure, .NET and AI',
  'Azure, .NET & AI',
  'Azure, .NET &amp; AI',
  'Azure, .NET or AI',
  'Microsoft, Azure and .NET teams',
  'Microsoft/Azure/.NET',
];

/** Returns every retired positioning phrase found in the text (case-insensitive, `&amp;` included, any whitespace run as one space). */
export const findRetiredPositioning = (text: string): string[] => {
  const lower = text.replace(/\s+/g, ' ').toLowerCase();
  return RETIRED_PHRASES.filter((p) => lower.includes(p.toLowerCase()));
};

const root = resolve(__dirname, '../..');
const read = (rel: string): string => readFileSync(resolve(root, rel), 'utf8');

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

describe('positioning guards: retired-phrase matcher', () => {
  it.each(RETIRED_PHRASES)('flags %s, case-insensitively', (phrase) => {
    expect(findRetiredPositioning(`We are ${phrase.toUpperCase()} specialists.`)).toEqual([phrase]);
    expect(findRetiredPositioning(`We are ${phrase.toLowerCase()} specialists.`)).toEqual([phrase]);
  });

  it('flags the &amp; variant of the ampersand phrase', () => {
    expect(findRetiredPositioning('Senior Azure, .NET &amp; AI engineers')).toEqual(['Azure, .NET &amp; AI']);
  });

  it('flags a phrase split across a line break', () => {
    expect(findRetiredPositioning('Senior Azure,\n      .NET and AI engineers')).toEqual(['Azure, .NET and AI']);
  });

  it('does not flag legitimate .NET wording or the constant name', () => {
    expect(findRetiredPositioning('.NET Modernization Services')).toEqual([]);
    expect(findRetiredPositioning('POSITIONING_LINE')).toEqual([]);
    expect(findRetiredPositioning(POSITIONING_LINE)).toEqual([]);
  });
});

describe('positioning guards: rendered routes and metadata (R2)', () => {
  it('covers all 19 indexable routes', () => {
    expect(siteRoutes).toHaveLength(19);
  });

  describe.each(siteRoutes.map((r) => [r.path, r] as const))('route %s', (path, r) => {
    it('renders a document body (navbar and footer included) free of retired phrases', () => {
      renderAt(path);
      const text = document.body.textContent ?? '';
      expect(text.length, `route ${path}: body is empty`).toBeGreaterThan(0);
      expect(findRetiredPositioning(text), `route ${path}`).toEqual([]);
    });

    it('has JSON-LD free of retired phrases', () => {
      const jsonLd = jsonLdForRoute(r);
      expect(jsonLd.length, `route ${path}: no JSON-LD`).toBeGreaterThan(0);
      expect(findRetiredPositioning(JSON.stringify(jsonLd)), `route ${path}`).toEqual([]);
    });

    it('has route title, description and ogDescription free of retired phrases', () => {
      const meta = [r.title, r.description, 'ogDescription' in r ? (r.ogDescription ?? '') : ''].join(' | ');
      expect(findRetiredPositioning(meta), `route ${path}`).toEqual([]);
    });
  });
});

describe('positioning guards: files on disk (R3)', () => {
  const publicFiles = readdirSync(resolve(root, 'public'))
    .filter((f) => /\.(txt|md|json)$/.test(f))
    .map((f) => `public/${f}`);
  const files = ['index.html', 'vite.config.ts', 'scripts/prerender.mjs', 'scripts/prerender-lib.mjs', ...publicFiles];

  it('finds the discovery files in app/public', () => {
    for (const f of [
      'public/llms.txt',
      'public/info.md',
      'public/info.txt',
      'public/info.json',
      'public/site.json',
      'public/sitemap.json',
    ]) {
      expect(publicFiles).toContain(f);
    }
  });

  it.each(files)('%s contains no retired phrase', (rel) => {
    const text = read(rel);
    expect(text.length, `${rel} is empty`).toBeGreaterThan(0);
    expect(findRetiredPositioning(text), rel).toEqual([]);
  });
});

describe('positioning guards: section placement (R4)', () => {
  it.each(['/', '/services'])('%s renders section#stack with all four language names', (path) => {
    const { container } = renderAt(path);
    const section = container.querySelector('section#stack');
    expect(section, `route ${path}: section#stack missing`).not.toBeNull();
    expect(languages.map((l) => l.name)).toEqual(['.NET', 'Python', 'Rust', 'TypeScript']);
    const headings = [...(section?.querySelectorAll('h3, h4') ?? [])].map((h) => h.textContent);
    expect(headings, `route ${path}`).toEqual(languages.map((l) => l.name));
  });

  it('/about renders section#how-we-work with all four operating rule titles', () => {
    const { container } = renderAt('/about');
    const section = container.querySelector('section#how-we-work');
    expect(section, 'section#how-we-work missing').not.toBeNull();
    expect(operatingRules).toHaveLength(4);
    expect(section?.querySelector('h2')?.textContent).toBe(OPERATING_RULES_HEADING);
    const titles = [...(section?.querySelectorAll('h3') ?? [])].map((h) => h.textContent);
    expect(titles).toEqual(operatingRules.map((rule) => rule.title));
  });

  it('/ai-agent-development-azure renders AI_STACK_LINE', () => {
    const { container } = renderAt('/ai-agent-development-azure');
    expect(container.textContent).toContain(AI_STACK_LINE);
  });

  it('on / section#stack sits between the Services and DeliveryProcess headings', () => {
    renderAt('/');
    const services = screen.getByRole('heading', { name: 'Do we solve your problem in your stack?' });
    const stack = document.querySelector('section#stack');
    const delivery = screen.getByRole('heading', { name: 'How embedded engineering works' });
    expect(stack, 'section#stack missing').not.toBeNull();
    const FOLLOWING = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(services.compareDocumentPosition(stack as Node) & FOLLOWING, 'stack must follow Services heading').toBeTruthy();
    expect((stack as Node).compareDocumentPosition(delivery) & FOLLOWING, 'DeliveryProcess heading must follow stack').toBeTruthy();
  });
});

describe('positioning guards: footer and FAQ (R5)', () => {
  it('renders POSITIONING_LINE in the footer on /', () => {
    const { container } = renderAt('/');
    const footer = container.querySelector('footer');
    expect(footer, 'footer missing').not.toBeNull();
    expect(footer?.textContent).toContain(POSITIONING_LINE);
  });

  it('renders the "Do you only work in .NET?" FAQ on /services', () => {
    const { container } = renderAt('/services');
    expect(container.textContent).toContain('Do you only work in .NET?');
  });
});
