export type StackLanguage = {
  name: string;
  usedFor: string;
};

export type OperatingRule = {
  title: string;
  detail: string;
};

/** Joins names as `A, B, C and D`; two names as `A and B`; one name as `A`; no names as `''`. */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export const languages: readonly StackLanguage[] = [
  {
    name: '.NET',
    usedFor: 'Enterprise applications, APIs and modernization of .NET Framework systems onto modern .NET and Azure.',
  },
  {
    name: 'Python',
    usedFor: 'AI agents, retrieval and evaluation pipelines, data processing and automation.',
  },
  {
    name: 'Rust',
    usedFor: 'Performance-sensitive services, command-line tools and data processing where speed and memory safety matter.',
  },
  {
    name: 'TypeScript',
    usedFor: 'Web front ends, Azure Functions and Node.js APIs, and developer tooling.',
  },
];

export const aiFrameworks: readonly string[] = [
  'Microsoft Agent Framework',
  'Semantic Kernel',
  'LangGraph',
  'OpenAI Agents SDK',
  'Claude Agent SDK',
];

export const operatingRules: readonly OperatingRule[] = [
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
];

export const PLATFORM_LABEL = 'Azure and AI';

export const LANGUAGES_LABEL = joinNames(languages.map((l) => l.name));

export const POSITIONING_LINE = `Senior ${PLATFORM_LABEL} engineers who embed with your team and ship production systems in ${LANGUAGES_LABEL}.`;

export const AI_STACK_LINE =
  'We build agents in Python or .NET on Microsoft Agent Framework, Semantic Kernel, LangGraph, the OpenAI Agents SDK or the Claude Agent SDK, connect tools over MCP, and design for more than one model so you are not locked to a single vendor.';

export const STACK_HEADING = 'Languages and stacks we ship in';

export const STACK_INTRO =
  'Azure is the platform; the language follows your team and the problem. We work in the codebase you already have and pick the right tool for new services.';

export const OPERATING_RULES_HEADING = 'How we work';
