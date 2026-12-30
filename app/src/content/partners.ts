import type { Faq } from '../site/types';
import type { ContentBlock } from './fde';

/** Copy for /for-microsoft-partners. */

export const partnerIntro: string[] = [
  'Small Microsoft partners are often good at licensing, tenant administration and support, and then a client asks for something else: an engineer who will sit with their team and build an AI agent, move an application to Azure or rebuild an old .NET system. Hiring for one request is slow and risky. Turning the request down hands the client to someone else.',
  'We can supply that forward-deployed engineer: a senior engineer who works inside your client’s repos, standups and Azure tenant, ships the system and hands it over. You keep the account and the relationship, and you decide how we are introduced.',
];

export const partnerWays: ContentBlock[] = [
  {
    title: 'Under your name',
    text: 'White-label delivery is available. The engineer works as part of your team, uses the accounts and templates you provide and reports through your lead. How we are introduced to your client, and how any request your client raises with us directly is handled, are agreed in writing with you before anyone meets the client.',
  },
  {
    title: 'Corp-to-corp contracting',
    text: 'King David Consulting LLC contracts with your company, not with your client. One agreement covers scope, confidentiality, ownership of the work, access rules and payment terms. You keep your own contract with the client and set your own price to them. If your client requires particular security or data handling clauses, send them early so they can be reviewed before work starts.',
  },
];

export const partnerProcess: ContentBlock[] = [
  {
    title: 'Scoping',
    text: 'You describe the client’s problem. We join a discovery conversation, in your name if you prefer, and write a short scope: the workflow or system, what is excluded, the access needed, the measures of success and the offer that fits. A Diagnostic Sprint is the usual first step when the request is still vague.',
  },
  {
    title: 'Delivery',
    text: 'Work happens in the client’s repositories and tenant with least-privilege access. How you receive progress updates and how scope changes are approved are agreed with you for each engagement.',
  },
  {
    title: 'Handover',
    text: 'The engagement ends with code and prompts in the client’s repositories, tests, runbooks, running costs and removal of our access. Your support team gets a walkthrough so that it can take first-line support afterwards.',
  },
];

export const partnerServices: { path: string; label: string; fit: string }[] = [
  {
    path: '/azure-migration-modernization',
    label: 'Azure migration and modernization',
    fit: 'when a client needs a move planned and carried out, not just licensed.',
  },
  {
    path: '/microsoft-copilot-consulting',
    label: 'Microsoft Copilot consulting',
    fit: 'when permissions and data oversharing have to be reviewed before a rollout.',
  },
  {
    path: '/ai-agent-development-azure',
    label: 'Azure AI agent development',
    fit: 'when a client wants one agent workflow proven in production.',
  },
  { path: '/dotnet-modernization', label: '.NET modernization', fit: 'when an old .NET Framework application is holding a project back.' },
  {
    path: '/azure-cost-optimization',
    label: 'Azure cost optimization',
    fit: 'when a managed-services client is questioning their Azure bill.',
  },
  {
    path: '/for-ministries',
    label: 'Ministries and nonprofits',
    fit: 'when your client is a church, ministry or faith-based nonprofit.',
  },
];

export const partnerFaqs: Faq[] = [
  {
    question: 'How is contact with our client handled?',
    answer:
      'The client relationship is yours. How we are introduced and how requests raised during an engagement are routed are agreed with you in writing before work starts.',
  },
  {
    question: 'Can the engineer appear as part of our company?',
    answer:
      'Yes, white-label delivery is available. Tell us what your client should be told and what your contract with them allows before the first meeting.',
  },
  {
    question: 'Who owns the code?',
    answer:
      'Ownership transfers once invoices are paid, on the terms in our agreement with you, so that you can pass it to your client under your own contract.',
  },
  {
    question: 'Can we start with a small piece of work?',
    answer:
      'Yes. A fixed-scope review or a Diagnostic Sprint lets you and your client see how we work before committing to a pilot or an embedded engineer.',
  },
];
