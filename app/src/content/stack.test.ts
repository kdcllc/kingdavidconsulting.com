import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AI_STACK_LINE,
  LANGUAGES_LABEL,
  OPERATING_RULES_HEADING,
  PLATFORM_LABEL,
  POSITIONING_LINE,
  STACK_HEADING,
  STACK_INTRO,
  aiFrameworks,
  joinNames,
  languages,
  operatingRules,
} from './stack';

const BANNED = [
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
  'exploring',
  'realizing',
];

describe('joinNames', () => {
  it('joins four names with commas and a final "and"', () => {
    expect(joinNames(['A', 'B', 'C', 'D'])).toBe('A, B, C and D');
  });
  it('returns an empty string for no names', () => {
    expect(joinNames([])).toBe('');
  });
  it('handles one and two names', () => {
    expect(joinNames(['A'])).toBe('A');
    expect(joinNames(['A', 'B'])).toBe('A and B');
  });
});

describe('stack content contract', () => {
  it('pins the label and positioning strings', () => {
    expect(PLATFORM_LABEL).toBe('Azure and AI');
    expect(LANGUAGES_LABEL).toBe('.NET, Python, Rust and TypeScript');
    expect(POSITIONING_LINE).toBe(
      'Senior Azure and AI engineers who embed with your team and ship production systems in .NET, Python, Rust and TypeScript.',
    );
  });

  it('derives LANGUAGES_LABEL from languages', () => {
    expect(LANGUAGES_LABEL).toBe(joinNames(languages.map((l) => l.name)));
  });

  it('computes LANGUAGES_LABEL with joinNames in the source rather than a literal', () => {
    const source = readFileSync(resolve(__dirname, 'stack.ts'), 'utf8');
    expect(source).toMatch(/export const LANGUAGES_LABEL = joinNames\(/);
  });

  it('pins headings, intro and AI stack line', () => {
    expect(STACK_HEADING).toBe('Languages and stacks we ship in');
    expect(STACK_INTRO).toBe(
      'Azure is the platform; the language follows your team and the problem. We work in the codebase you already have and pick the right tool for new services.',
    );
    expect(OPERATING_RULES_HEADING).toBe('How we work');
    expect(AI_STACK_LINE).toBe(
      'We build agents in Python or .NET on Microsoft Agent Framework, Semantic Kernel, LangGraph, the OpenAI Agents SDK or the Claude Agent SDK, connect tools over MCP, and design for more than one model so you are not locked to a single vendor.',
    );
  });

  it('pins languages in order with exact usedFor text', () => {
    expect(languages).toEqual([
      {
        name: '.NET',
        usedFor: 'Enterprise applications, APIs and modernization of .NET Framework systems onto modern .NET and Azure.',
      },
      { name: 'Python', usedFor: 'AI agents, retrieval and evaluation pipelines, data processing and automation.' },
      {
        name: 'Rust',
        usedFor: 'Performance-sensitive services, command-line tools and data processing where speed and memory safety matter.',
      },
      { name: 'TypeScript', usedFor: 'Web front ends, Azure Functions and Node.js APIs, and developer tooling.' },
    ]);
  });

  it('pins aiFrameworks in order', () => {
    expect(aiFrameworks).toEqual(['Microsoft Agent Framework', 'Semantic Kernel', 'LangGraph', 'OpenAI Agents SDK', 'Claude Agent SDK']);
  });

  it('pins operatingRules in order with exact text', () => {
    expect(operatingRules).toEqual([
      {
        title: 'Embedded with real access',
        detail: 'We work in your repos, standups and Azure tenant with the access your own engineers have, not from a slide deck.',
      },
      {
        title: 'Own a measured outcome',
        detail: 'Build engagements start by measuring the baseline for the metric they are meant to move, so you can see whether it moved.',
      },
      {
        title: 'Working software early',
        detail: 'On build engagements we put a working slice in your environment early and improve it in reviewable increments.',
      },
      {
        title: 'Reusable IP you keep',
        detail:
          'Connectors, evaluation tests, templates and runbooks we build for you stay in your repos and, once invoices are paid, are yours to reuse.',
      },
    ]);
  });

  it('has no digits and no banned phrases in any string', () => {
    const strings = [
      PLATFORM_LABEL,
      LANGUAGES_LABEL,
      POSITIONING_LINE,
      AI_STACK_LINE,
      STACK_HEADING,
      STACK_INTRO,
      OPERATING_RULES_HEADING,
      ...languages.flatMap((l) => [l.name, l.usedFor]),
      ...aiFrameworks,
      ...operatingRules.flatMap((r) => [r.title, r.detail]),
    ];
    for (const s of strings) {
      expect(s).not.toMatch(/[0-9]/);
      for (const phrase of BANNED) expect(s.toLowerCase()).not.toContain(phrase);
    }
  });
});
