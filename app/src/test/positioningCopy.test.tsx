import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { getOffer } from '../content/offers';
import { faqsByPath } from '../content/faqs';
import { AI_STACK_LINE, POSITIONING_LINE } from '../content/stack';
import { CHALLENGE_ENDPOINT } from '../site/contactContract';
import { jsonLdForRoute } from '../site/jsonLd';
import { getRoute } from '../site/routes';
import { defined } from './defined';

// Expected values are byte-exact copies of _memory/work/goals/polyglot-positioning/copy-brief.md; edit both together.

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

const faqAnswer = (path: string, question: string): string | undefined => faqsByPath[path]?.find((f) => f.question === question)?.answer;

describe('positioning copy: offers', () => {
  it('pins the diagnostic-sprint summary and embedded-engineer forWho', () => {
    expect(getOffer('diagnostic-sprint').summary).toBe(
      'A two-week look at your current Azure or AI estate and codebase that ends with a scoped and priced next step.',
    );
    expect(getOffer('embedded-engineer').forWho).toBe(
      'Engineering teams that need senior Azure and AI capacity inside the team, in .NET, Python, Rust or TypeScript.',
    );
  });
});

describe('positioning copy: FAQs', () => {
  it('pins the /services and AI-page FAQ answers', () => {
    expect(faqAnswer('/services', 'What do you actually do?')).toBe(
      'We provide senior Azure and AI engineers who embed with your team and ship production systems in .NET, Python, Rust or TypeScript, across six service areas. Leaders can pick the closest match or send us a message through the contact form.',
    );
    expect(faqAnswer('/services', 'Do you only work on AI?')).toBe(
      'No. Azure platform work, application engineering and AI sit side by side, and we stay vendor-neutral across all of it. Teams can send us a message through the contact form to describe the system they need help with.',
    );
    expect(faqAnswer('/ai-agent-development-azure', 'Which frameworks and models do you use?')).toBe(
      'Whatever fits your architecture. We build in Python or .NET on Microsoft Agent Framework, Semantic Kernel, LangGraph, the OpenAI Agents SDK or the Claude Agent SDK, with MCP for tool access, and we stay vendor-neutral across models.',
    );
  });

  it('pins the new "Do you only work in .NET?" FAQ as the last /services entry', () => {
    const services = defined(faqsByPath['/services']);
    expect(services[services.length - 1]).toEqual({
      question: 'Do you only work in .NET?',
      answer:
        'No. We ship in .NET, Python, Rust and TypeScript, and the language follows your codebase and the problem. Teams can send us a message through the contact form to tell us what they run.',
    });
  });
});

describe('positioning copy: AI agent page', () => {
  it('renders the deliverable and the Frameworks, models and MCP section ending with AI_STACK_LINE', () => {
    const { container } = renderAt('/ai-agent-development-azure');
    const main = container.querySelector('main')?.textContent ?? '';
    expect(main).toContain(
      'Model and orchestration choices across Azure OpenAI and other models, built in Python or .NET on the agent framework that fits, with MCP tool connections where they fit.',
    );
    const heading = [...container.querySelectorAll('h2')].find((h) => h.textContent === 'Frameworks, models and MCP');
    expect(heading, 'section heading').toBeDefined();
    const description = heading?.parentElement?.querySelector('p.section-description')?.textContent ?? '';
    expect(description.endsWith(AI_STACK_LINE)).toBe(true);
  });
});

describe('positioning copy: discovery fields', () => {
  it('pins the /ai-agent-development-azure ogDescription', () => {
    expect(getRoute('/ai-agent-development-azure')?.ogDescription).toBe(
      'Production AI agent pilots on Azure in Python or .NET, with Agent Framework, Semantic Kernel or LangGraph, MCP and observability.',
    );
  });

  it('appends Python, Rust and TypeScript to the existing JSON-LD knowsAbout for /', () => {
    const route = getRoute('/');
    expect(route).toBeDefined();
    const org = jsonLdForRoute(route!).find((o) => {
      const type = (o as { '@type'?: unknown })['@type'];
      return Array.isArray(type) ? type.includes('Organization') : type === 'Organization';
    }) as { knowsAbout: string[] } | undefined;
    expect(org, 'Organization JSON-LD').toBeDefined();
    const about = org!.knowsAbout;
    expect(about.slice(-3)).toEqual(['Python', 'Rust', 'TypeScript']);
    expect(about.length).toBeGreaterThan(3);
    expect(about.slice(0, -3)).not.toContain('Python');
  });

  it('pins the info.json type', () => {
    expect((JSON.parse(read('public/info.json')) as { type: string }).type).toBe(
      'Professional Services - Forward-Deployed Azure and AI Engineering (FDE)',
    );
  });
});

describe('positioning copy: site tagline on disk', () => {
  it('index.html noscript block contains POSITIONING_LINE', () => {
    const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(read('index.html'))?.[1] ?? '';
    expect(noscript.replace(/\s+/g, ' ')).toContain(POSITIONING_LINE);
  });

  it('vite.config.ts manifest description is POSITIONING_LINE', () => {
    const description = /manifest:\s*\{[\s\S]*?\bdescription:\s*'([^']*)'/.exec(read('vite.config.ts'))?.[1];
    expect(description).toBe(POSITIONING_LINE);
  });

  it('prerender.mjs llms-full header contains POSITIONING_LINE', () => {
    const header = read('scripts/prerender.mjs')
      .split('\n')
      .find((l) => l.includes('const header'));
    expect(header, 'llms-full header line').toBeDefined();
    expect(header).toContain(POSITIONING_LINE);
  });

  it('llms.txt > line contains POSITIONING_LINE', () => {
    const quote = read('public/llms.txt')
      .split('\n')
      .find((l) => l.startsWith('>'));
    expect(quote, 'llms.txt quote line').toBeDefined();
    expect(quote).toContain(POSITIONING_LINE);
  });
});
