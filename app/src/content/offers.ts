export type OfferId =
  | 'diagnostic-sprint'
  | 'copilot-readiness'
  | 'azure-cost-review'
  | 'production-pilot'
  | 'embedded-engineer'
  | 'advisory';

export type Offer = {
  id: OfferId;
  name: string;
  startingPrice: string;
  duration: string;
  summary: string;
  deliverables: string[];
  priceDrivers: string;
  forWho: string;
};

export const offers: Offer[] = [
  {
    id: 'diagnostic-sprint',
    name: 'Diagnostic Sprint',
    startingPrice: 'from $4,500',
    duration: '2 weeks',
    summary: 'A two-week look at your current Azure or AI estate and codebase that ends with a scoped and priced next step.',
    deliverables: [
      'Current-state findings',
      'Architecture and risk review',
      'A scoped and priced next step',
    ],
    priceDrivers: 'The price depends on scope, the number of systems, the data involved and team size.',
    forWho: 'Teams that know something needs to change but need a clear, costed starting point.',
  },
  {
    id: 'copilot-readiness',
    name: 'Copilot Readiness Review',
    startingPrice: 'from $5,000',
    duration: 'Fixed scope',
    summary: 'A fixed-scope review of whether your Microsoft 365 tenant is safe and ready to roll Copilot out.',
    deliverables: [
      'Data-oversharing and permissions review',
      'Governance guardrails',
      'A pilot plan for named roles',
    ],
    priceDrivers: 'The price depends on tenant scope, the number of systems and data sources, and team size.',
    forWho: 'Microsoft 365 organizations that want Copilot without exposing data they should not.',
  },
  {
    id: 'azure-cost-review',
    name: 'Azure Cost Review',
    startingPrice: 'from $3,500',
    duration: 'Fixed scope; fee credited toward follow-on work',
    summary: 'A fixed-scope review of your Azure spend; the fee is credited toward any follow-on work.',
    deliverables: [
      'Spend analysis',
      'Waste findings ranked by savings',
      'A cost-control plan',
    ],
    priceDrivers: 'The price depends on the number of subscriptions and systems in scope and team size.',
    forWho: 'Teams whose Azure bill keeps growing and who want to know where the money goes.',
  },
  {
    id: 'production-pilot',
    name: 'Production Pilot',
    startingPrice: 'from $15,000',
    duration: '4–6 weeks',
    summary: 'One working workflow built and running in production, with a clear go or no-go decision at the end.',
    deliverables: [
      'One working workflow in production',
      'Evaluation and test measures',
      'A go/no-go decision',
    ],
    priceDrivers: 'The price depends on scope, the systems and data the workflow touches, and team size.',
    forWho: 'Teams with a specific AI or automation workflow they want proven in production, not in a slide deck.',
  },
  {
    id: 'embedded-engineer',
    name: 'Embedded Engineer',
    startingPrice: 'from $12,000/month',
    duration: '2 days a week, 3-month minimum',
    summary: 'A senior engineer who works in your repos, standups and tenant and ships on your roadmap.',
    deliverables: [
      'A senior engineer in your repos, standups and tenant',
      'Shipping on your roadmap',
    ],
    priceDrivers: 'The price depends on scope, the systems involved, and team size.',
    forWho: 'Engineering teams that need senior Azure and AI capacity inside the team, in .NET, Python, Rust or TypeScript.',
  },
  {
    id: 'advisory',
    name: 'Advisory',
    startingPrice: 'from $3,000/month',
    duration: 'Monthly',
    summary: 'Ongoing architecture and delivery guidance from senior engineers, without a full embed.',
    deliverables: [
      'Architecture and delivery guidance',
      'Design and code reviews',
    ],
    priceDrivers: 'The price depends on scope, the systems involved, and team size.',
    forWho: 'Teams that have the people to build but want a senior second opinion on design and delivery.',
  },
];

export const getOffer = (id: OfferId): Offer => {
  const offer = offers.find((o) => o.id === id);
  if (!offer) throw new Error(`Unknown offer id: ${id}`);
  return offer;
};

export const STEWARDSHIP_RATE = '20% off every engagement for registered 501(c)(3) ministries and nonprofits.';

export type EngagementTerm = {
  id: 'ownership' | 'exit' | 'handover' | 'vendor-neutral';
  title: string;
  detail: string;
};

export const ENGAGEMENT_TERMS: EngagementTerm[] = [
  {
    id: 'ownership',
    title: 'You own everything',
    detail:
      'You own all code, IP and documentation once invoices are paid. Work happens in your repos and your Azure/Microsoft 365 tenant.',
  },
  {
    id: 'exit',
    title: "Exit with 30 days' notice",
    detail: "Embedded Engineer and Advisory retainers can be ended with 30 days' notice after the minimum term.",
  },
  {
    id: 'handover',
    title: 'A real handover',
    detail: 'Every engagement ends with runbooks, architecture decision records and a handover session.',
  },
  {
    id: 'vendor-neutral',
    title: 'Vendor-neutral',
    detail: 'We do not resell licenses or take vendor referral fees.',
  },
];

export const RESPONSE_PROMISE = 'We reply within one business day.';

export const CAPACITY_LINE =
  'We take a small number of engagements at a time, so the engineers you meet are the engineers who build.';
