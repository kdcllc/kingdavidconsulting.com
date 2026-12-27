import { render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { CHALLENGE_ENDPOINT } from '../site/contactContract';
import { defined } from './defined';

// Integration pins for the ministries-oss-proof goal. Every expected literal is written here (from the
// goal's copy-brief), not imported from the content modules, so a data change turns this file red.

const MINISTRIES = [
  { name: 'ElijahNet', url: 'https://elijahnet.net/', scope: 'Ebooks and back-end systems' },
  {
    name: 'Word of Messiah Ministries',
    url: 'https://wordofmessiah.org/',
    scope: "Ebooks, and a Microsoft 365 setup under Microsoft's nonprofit licensing",
  },
  { name: 'Chavah Messianic Radio', url: 'https://messianicradio.com/', scope: 'Web app development' },
] as const;

const EXPERIENCE_LINE =
  'Our engineers bring more than 25 years of hands-on experience building, shipping and running production software, from .NET Framework systems to AI agents on Azure.';
const CAPABILITIES_HEADING = 'What an embedded engineer brings to your team';
const CAPABILITIES_INTRO_SENTENCE = 'The open-source projects below are samples of our code, not the limit of what we build.';
const MINISTRIES_INTRO_FRAGMENT = 'They are examples, not the limit';
const ORG_URL = 'https://github.com/kdcllc';
const FAQ_QUESTION = 'Why are there no named client case studies or outcome numbers yet?';
const FAQ_ANSWER =
  'We do not publish case studies or results that we cannot verify, so this page shows only what teams can inspect today: what our embedded engineers deliver, our open-source projects on GitHub, the ministries we have served, and logos from previous client engagements and related delivery experience. Teams who want to see how we work can start with the Diagnostic Sprint.';

const AREAS = [
  {
    id: 'dotnet',
    service: '.NET application engineering',
    deliverable: 'An upgrade plan ranked by risk and value, agreed with your team',
    href: '/dotnet-modernization',
    linkLabel: 'See .NET modernization',
    repos: ['CronScheduler.AspNetCore', 'Bet.AspNetCore'],
  },
  {
    id: 'azure',
    service: 'Azure platform, migration and security',
    deliverable: 'Terraform or Bicep for every resource we create',
    href: '/azure-migration-modernization',
    linkLabel: 'See Azure migration and modernization',
    repos: ['NetCore.HashiCorp.Vault', 'Moedim.ACA.Sessions'],
  },
  {
    id: 'ai',
    service: 'AI agents and automation',
    deliverable: 'A working agent in your environment early, improved in reviewable increments',
    href: '/ai-agent-development-azure',
    linkLabel: 'See AI agent development on Azure',
    repos: ['SemanticKernel-MultiAgent-Copilot-Integration', 'sk-mcp-playwright'],
  },
  {
    id: 'web',
    service: 'Web apps and digital publishing',
    deliverable: 'Web apps and APIs built in your repos and deployed to your cloud',
    href: '/contact',
    linkLabel: 'Tell us about your web or publishing project',
    repos: [],
  },
  {
    id: 'm365',
    service: 'Microsoft 365 and Copilot',
    deliverable: 'Tenant setup with multi-factor sign-in, backups and access rules',
    href: '/microsoft-copilot-consulting',
    linkLabel: 'See Microsoft Copilot consulting',
    repos: [],
  },
  {
    id: 'integrations',
    service: 'Integrations and business systems',
    deliverable: 'Real-time and scheduled integrations with retries and monitoring',
    href: '/contact',
    linkLabel: 'Tell us which systems you need connected',
    repos: [],
  },
] as const;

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

const byId = (container: HTMLElement, id: string): HTMLElement => {
  const el = container.querySelector<HTMLElement>(`#${id}`);
  if (!el) throw new Error(`#${id} not found`);
  return el;
};

const NEW_TAB = /\(opens in a new tab\)$/;
const linkNamed = (scope: HTMLElement, name: string) => {
  const matches = within(scope)
    .getAllByRole('link')
    .filter((a) => (a.textContent ?? '').replace(NEW_TAB, '').trim() === name);
  expect(matches, `link "${name}"`).toHaveLength(1);
  return defined(matches[0]);
};

const expectMinistryLinks = (scope: HTMLElement) => {
  for (const m of MINISTRIES) {
    const a = linkNamed(scope, m.name);
    expect(a.getAttribute('href')).toBe(m.url);
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
  }
};

describe('/for-ministries', () => {
  it('lists the three ministries with exact links and scopes', () => {
    const { container } = renderAt('/for-ministries');
    within(container).getByRole('heading', { level: 2, name: 'Ministries we have served' });
    const section = byId(container, 'ministries-served');
    expectMinistryLinks(section);
    for (const m of MINISTRIES) {
      expect(within(section).getAllByText(`What we did: ${m.scope}`), m.name).toHaveLength(1);
    }
  });

  it('shows the intro stating the ministries are examples, not the limit', () => {
    const { container } = renderAt('/for-ministries');
    expect(byId(container, 'ministries-served').textContent).toContain(MINISTRIES_INTRO_FRAGMENT);
  });

  it('keeps exactly one h1', () => {
    const { container } = renderAt('/for-ministries');
    expect(container.querySelectorAll('h1')).toHaveLength(1);
  });
});

describe.each(['/', '/about'])('%s ministries band', (path) => {
  it('shows the three ministry links inside #ministries', () => {
    const { container } = renderAt(path);
    expectMinistryLinks(byId(container, 'ministries'));
  });

  it('keeps exactly one h1', () => {
    const { container } = renderAt(path);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
  });
});

describe('/about', () => {
  it('shows the experience line byte-exact', () => {
    const { container } = renderAt('/about');
    const items = [...byId(container, 'about').querySelectorAll('li')].filter((li) => li.textContent === EXPERIENCE_LINE);
    expect(items).toHaveLength(1);
  });

  it('lists the compact ministries before the /for-ministries link inside #ministries', () => {
    const { container } = renderAt('/about');
    const band = byId(container, 'ministries');
    const first = linkNamed(band, 'ElijahNet');
    const last = linkNamed(band, 'Chavah Messianic Radio');
    const more = band.querySelector('a[href="/for-ministries"]');
    expect(more).not.toBeNull();
    const FOLLOWING = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(first.compareDocumentPosition(more as Element) & FOLLOWING).toBeTruthy();
    expect(last.compareDocumentPosition(more as Element) & FOLLOWING).toBeTruthy();
  });
});

describe('/', () => {
  it('shows the experience line in the About section', () => {
    const { container } = renderAt('/');
    const items = [...byId(container, 'about').querySelectorAll('li')].filter((li) => li.textContent === EXPERIENCE_LINE);
    expect(items).toHaveLength(1);
  });
});

describe('/work', () => {
  it('keeps exactly one h1', () => {
    const { container } = renderAt('/work');
    expect(container.querySelectorAll('h1')).toHaveLength(1);
  });

  it('renders the capabilities heading, experience line and intro sentence', () => {
    const { container } = renderAt('/work');
    const section = byId(container, 'capabilities');
    within(section).getByRole('heading', { level: 2, name: CAPABILITIES_HEADING });
    expect([...section.querySelectorAll('p')].filter((p) => p.textContent === EXPERIENCE_LINE)).toHaveLength(1);
    expect(section.textContent).toContain(CAPABILITIES_INTRO_SENTENCE);
  });

  it('gives the capabilities h2 the section-title classes', () => {
    const { container } = renderAt('/work');
    const h2 = byId(container, 'capabilities-heading');
    expect(h2.tagName).toBe('H2');
    expect(h2.classList.contains('section-title')).toBe(true);
    expect(h2.classList.contains('section-title--left')).toBe(true);
  });

  it('renders the six area h3s in order', () => {
    const { container } = renderAt('/work');
    const h3s = [...byId(container, 'capabilities').querySelectorAll('h3')].map((h) => h.textContent);
    expect(h3s).toEqual(AREAS.map((a) => a.service));
  });

  it.each(AREAS)('area $id: deliverable, link and repos', (area) => {
    const { container } = renderAt('/work');
    const card = byId(container, 'capabilities').querySelector<HTMLElement>(`[data-capability="${area.id}"]`);
    expect(card, area.id).not.toBeNull();
    const scope = card as HTMLElement;
    expect(within(scope).getAllByText(area.deliverable)).toHaveLength(1);

    const link = within(scope).getByRole('link', { name: area.linkLabel });
    expect(link.getAttribute('href')).toBe(area.href);

    const externals = [...scope.querySelectorAll('a[target="_blank"]')];
    expect(externals.map((a) => a.getAttribute('href'))).toEqual(area.repos.map((r) => `${ORG_URL}/${r}`));
    for (const a of externals) expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    if (area.repos.length === 0) expect(scope.querySelector('.capability-repos')).toBeNull();
  });

  it('links the GitHub org once from the capabilities section', () => {
    const { container } = renderAt('/work');
    const org = [...byId(container, 'capabilities').querySelectorAll('a')].filter((a) => a.getAttribute('href') === ORG_URL);
    expect(org).toHaveLength(1);
    expect(defined(org[0]).getAttribute('target')).toBe('_blank');
    expect(defined(org[0]).getAttribute('rel')).toBe('noopener noreferrer');
    expect(defined(org[0]).textContent).toContain('See all our open-source projects on GitHub');
  });

  it('cites https://github.com/kdcllc/skills exactly once, in the OssProof card', () => {
    const { container } = renderAt('/work');
    const hrefs = [...container.querySelectorAll('a')].filter((a) => a.getAttribute('href') === 'https://github.com/kdcllc/skills');
    expect(hrefs).toHaveLength(1);
    expect(byId(container, 'open-source').querySelector('a[href="https://github.com/kdcllc/skills"]')).not.toBeNull();
    expect(byId(container, 'capabilities').querySelector('a[href="https://github.com/kdcllc/skills"]')).toBeNull();
  });

  it('renders the FULL ministries section with intro, kicker and scopes', () => {
    const { container } = renderAt('/work');
    const section = byId(container, 'ministries-served');
    within(section).getByRole('heading', { level: 2, name: 'Ministries we have served' });
    expect(section.textContent).toContain(MINISTRIES_INTRO_FRAGMENT);
    expect(within(section).getAllByText('Ministry work')).toHaveLength(1);
    expectMinistryLinks(section);
    for (const m of MINISTRIES) {
      expect(within(section).getAllByText(`What we did: ${m.scope}`), m.name).toHaveLength(1);
    }
    expect(within(section).getAllByText('What we did: Web app development')).toHaveLength(1);
  });

  it('renders the FAQ question and byte-exact answer', () => {
    const { container } = renderAt('/work');
    const summary = [...container.querySelectorAll('summary')].find((s) => s.textContent === FAQ_QUESTION);
    expect(summary, 'FAQ question').toBeDefined();
    expect(summary?.nextElementSibling?.textContent).toBe(FAQ_ANSWER);
  });
});
