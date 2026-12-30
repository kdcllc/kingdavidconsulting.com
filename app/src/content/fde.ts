import type { Faq } from '../site/types';
import { getOffer, type OfferId } from './offers';

/** Copy for /forward-deployed-engineer and /fde-vs-staff-augmentation. Prices and durations come from offers.ts. */

export type ContentBlock = { title: string; text: string };

export type FdePathStep = { offerId: OfferId; name: string; startingPrice: string; duration: string; text: string };

const step = (offerId: OfferId, text: string): FdePathStep => {
  const { name, startingPrice, duration } = getOffer(offerId);
  return { offerId, name, startingPrice, duration, text };
};

export const fdeDefinition: string[] = [
  'A forward-deployed engineer is a senior software engineer who works inside your team instead of handing work over the wall from outside it. The engineer joins your standups, reads and changes code in your repos, deploys into your cloud tenant and takes responsibility for a result that has to run in production. The job is not finished when a document is delivered. It is finished when the system works, your people understand it and they can keep it running without help.',
  'The term is most often used for AI and data work, where the difficult part is rarely the model. The difficult parts are the data it may read, the permissions around that data, the way an answer is checked, the cost of running it and the habits of the people who have to use it. Those problems are only visible from inside the organization, which is why the engineer is embedded rather than remote from the decisions.',
  'An embedded engineer also differs from a product vendor. We do not arrive with a platform you have to adopt. We build with the tools your team already runs, mostly Azure with .NET, Python, Rust or TypeScript, and we choose new components only when the existing ones cannot do the job. You own the code, the configuration and the documentation once invoices are paid.',
];

export const fdeDayToDay: ContentBlock[] = [
  {
    title: 'Finds the real problem',
    text: 'Sits with the people who do the work, watches where time and errors accumulate, and turns a broad request such as "add AI" into one workflow with a clear owner, a clear input and a clear measure of success.',
  },
  {
    title: 'Writes and ships code',
    text: 'Opens pull requests in your repositories, follows your review rules, extends your pipelines and deploys through the same path as the rest of your software, so nothing depends on a private environment.',
  },
  {
    title: 'Works through access and governance',
    text: 'Requests the least access needed, works with your security and platform owners on identity, network and data rules, and records what was granted so that it can be removed later.',
  },
  {
    title: 'Measures before claiming',
    text: 'Builds a small evaluation set from your own examples, agrees what a wrong answer costs and reports results plainly, including the cases where the approach does not work.',
  },
  {
    title: 'Teaches while building',
    text: 'Pairs with your developers, explains decisions in writing and leaves architecture decision records, so that knowledge stays with your team instead of leaving with the engineer.',
  },
];

export const fdeHireWhen: string[] = [
  'You have a specific workflow that should be in production, and a prototype or slide deck has not got you there.',
  'Your developers are capable but have not yet shipped on Azure AI services, or do not have the time to learn while delivering the roadmap.',
  'The work crosses data, identity, application code and operations, and no single person inside the team owns all of it.',
  'You want senior judgment in the code itself rather than a report about what someone else should build.',
  'A business owner is ready to make decisions every week and someone can grant access to the systems involved.',
];

export const fdeDoNotHireWhen: string[] = [
  'You need many developers to work through a well specified backlog. Staff augmentation or an ordinary hire is cheaper and simpler.',
  'You want a strategy document or a vendor shortlist only, with no intention to build afterwards.',
  'Nobody can give access to repositories, data or a tenant. An engineer who cannot touch the system cannot deliver it.',
  'There is no one on your side to receive the handover. Without an owner, any system decays.',
  'An off-the-shelf product already does the job well enough. We will say so.',
];

export const fdePath: FdePathStep[] = [
  step(
    'diagnostic-sprint',
    'We read the code and the Azure estate, talk to the people involved and finish with written findings, the risks that matter and a scoped, priced next step. You can stop here and use the findings with your own team.',
  ),
  step(
    'production-pilot',
    'One workflow is built and run in production, with evaluation measures agreed at the start. The pilot ends with an explicit go or no-go decision, so a weak idea does not turn into a permanent project.',
  ),
  step(
    'embedded-engineer',
    'When the pilot is worth extending, a senior engineer stays in your repos, standups and tenant and ships the next items on your roadmap while your own developers take over more of the work.',
  ),
];

export const fdeHandoverChecklist: ContentBlock[] = [
  {
    title: 'Code',
    text: 'All source and infrastructure definitions are merged into your repositories, and your team can build and deploy them.',
  },
  {
    title: 'Prompts',
    text: 'Prompts, system instructions and agent configuration are versioned beside the code, with a note on why each rule exists.',
  },
  { title: 'Tests', text: 'Automated tests and the evaluation set run in your pipeline, and the expected results are written down.' },
  {
    title: 'Runbooks',
    text: 'Plain instructions cover deployment, rollback, common failures, alerts and who to contact inside your organization.',
  },
  {
    title: 'Running costs',
    text: 'The services that bill, what drives each charge, the budget alerts in place and the first things to reduce if the bill grows.',
  },
  {
    title: 'Access removal',
    text: 'Every account, role assignment, key and token granted to us is listed, removed and confirmed by your administrator.',
  },
];

export const fdeNotThis: string =
  'Some ordinary advisory consulting is now sold under this name. If the engagement produces recommendations, workshops and roadmaps but no engineer commits code to your repository or answers for how it behaves in production, it is advisory work. Advisory work can be useful, and we offer it as its own service at a different price, but it is not forward-deployed engineering. A fair test is to ask who will open the pull requests and who will write the runbook.';

export const fdePricing: string =
  'Engagements are priced from a published starting price, and the scope, the number of systems, the data involved and the size of your team set the final figure. The Diagnostic Sprint and the Production Pilot have a defined shape and a defined end. The Embedded Engineer offer is a monthly retainer with a minimum term that can be ended with notice afterwards.';

export const fdeFaqs: Faq[] = [
  {
    question: 'How is a forward-deployed engineer different from a consultant?',
    answer:
      'A consultant usually advises and hands over recommendations. A forward-deployed engineer writes and deploys the system inside your repos and tenant and then hands the running result to your team.',
  },
  {
    question: 'Do we need an AI project to use this model?',
    answer:
      'No. The same way of working fits Azure migration, .NET modernization and cost work, wherever the result has to run in production and your team has to own it afterwards.',
  },
  {
    question: 'How much of our team’s time is needed?',
    answer:
      'Plan for a business owner who can make weekly decisions, an administrator who can grant access and at least one developer who will receive the handover.',
  },
  {
    question: 'Who owns what gets built?',
    answer:
      'You own all code, IP and documentation once invoices are paid. Work happens in your repositories and your tenant from the first day.',
  },
  {
    question: 'What happens when the engagement ends?',
    answer:
      'We complete the handover checklist, walk your team through the runbooks and decision records, and your administrator removes our access.',
  },
];

export const comparisonColumns = ['Forward-deployed engineer', 'Staff augmentation', 'Traditional consulting firm'] as const;

export type ComparisonRow = { aspect: string; values: readonly [string, string, string] };

export const comparisonRows: ComparisonRow[] = [
  {
    aspect: 'Ownership',
    values: [
      'Owns a result and builds it in your repos; you own the code.',
      'Owns assigned tasks; you own the design and the result.',
      'Owns its deliverables, which are often documents or a separately run project.',
    ],
  },
  {
    aspect: 'Accountability',
    values: [
      'Answers for whether the system works in production.',
      'Answers for hours worked and tasks completed.',
      'Answers for the statement of work.',
    ],
  },
  {
    aspect: 'Ramp-up',
    values: [
      'A short, deliberate discovery, then code in your repository.',
      'As long as your onboarding takes.',
      'A discovery phase run by the firm before building starts.',
    ],
  },
  {
    aspect: 'Pricing model',
    values: [
      'Fixed-shape offers or a monthly retainer with published starting prices.',
      'Time and materials per person.',
      'Project fee or day rates for a team.',
    ],
  },
  {
    aspect: 'Knowledge transfer',
    values: [
      'Built into the work: pairing, decision records, runbooks and a handover.',
      'Depends on how you manage it.',
      'Often a closing presentation and documentation.',
    ],
  },
  {
    aspect: 'Who manages',
    values: [
      'The engineer plans the work with your business owner.',
      'Your managers direct the daily work.',
      'The firm’s project or engagement manager.',
    ],
  },
  {
    aspect: 'Best fit',
    values: [
      'A production outcome that crosses data, code and operations.',
      'Extra capacity for a well defined backlog.',
      'Large programs that need many roles or formal assurance.',
    ],
  },
];

export const comparisonSections: { id: string; title: string; paragraphs: string[] }[] = [
  {
    id: 'ownership',
    title: 'The question that separates them: who answers for the result',
    paragraphs: [
      'All three models put outside people on your problem, and the job titles can look identical. The practical difference is what each party has promised. Staff augmentation promises capacity: a person with certain skills is available for a number of hours and does what your managers assign. A traditional consulting firm promises the deliverables named in a statement of work. A forward-deployed engineer promises a working outcome inside your own environment, and stays with the problem through design, code, deployment and the first weeks of real use.',
      'None of these promises is better in every case. If you already have a clear design and a lead who can direct the work, adding capacity is sensible and usually the lower cost choice. If you need a broad program with many specialist roles, formal sign-off and a large team, a consulting firm is built for that. The embedded model fits the gap between them: the problem is important, it is not yet fully specified, and it needs someone senior who can both decide and build inside your repos.',
    ],
  },
  {
    id: 'management',
    title: 'What it costs you to manage each one',
    paragraphs: [
      'Staff augmentation moves management onto you. Your leads write the tickets, review the design, resolve blockers and decide when something is done. That works well when those leads exist and have time. When they do not, the added person waits, guesses or builds something that nobody can maintain.',
      'A consulting firm brings its own management, which protects your time but puts a layer between your people and the builders. Questions travel through a project manager, and changes may require a new statement of work. An embedded engineer takes on the planning directly with your business owner and your developers. You still need to make decisions and grant access, but you do not have to design the daily work.',
    ],
  },
  {
    id: 'after',
    title: 'What is left when they go',
    paragraphs: [
      'Judge any of these models by the week after it ends. Can your team deploy the system, explain why it was built that way, find the cause of a failure and see what it costs to run? With staff augmentation, the answer depends on whether your own process captured that knowledge. With a consulting firm, it depends on what the statement of work listed. In the forward-deployed model, the handover is part of the work from the start: code and prompts in your repositories, tests in your pipeline, runbooks, running costs and removal of our access.',
      'Before signing with anyone, ask for the handover list in writing, ask who will write the code and ask what happens if you stop after the first stage. Clear answers to those three questions tell you more than the name of the model.',
    ],
  },
];
