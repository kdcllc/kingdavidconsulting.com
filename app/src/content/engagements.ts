import type { OfferId } from './offers';

/**
 * Typical engagement walkthroughs, one per service page. They describe how the entry offer usually runs.
 * Week ranges stay inside the durations published in offers.ts; fixed-scope reviews and follow-on phases
 * publish no week count, so those steps are named by position instead.
 */
export type EngagementStep = { when: string; title: string; happens: string; get: string };

export type Engagement = {
  path: string;
  offerId: OfferId;
  sampleAnchor: 'cost-review' | 'migration-readiness' | 'ai-go-no-go';
  steps: readonly EngagementStep[];
};

export const WALKTHROUGH_HEADING = 'How a typical engagement runs';
export const WALKTHROUGH_NOTE = 'Typical timeline; your engagement is scoped to your systems.';

export const engagements: readonly Engagement[] = [
  {
    path: '/azure-migration-modernization',
    offerId: 'diagnostic-sprint',
    sampleAnchor: 'migration-readiness',
    steps: [
      {
        when: 'Week 1',
        title: 'Diagnostic',
        happens: 'We inventory the estate and map application, database, identity and network dependencies with your engineers.',
        get: 'Current-state findings you can check against your own records.',
      },
      {
        when: 'Week 2',
        title: 'Rank and scope',
        happens: 'We review architecture and risk and rank workloads by risk and value.',
        get: 'A risk review and a scoped and priced next step.',
      },
      {
        when: 'After the Sprint',
        title: 'Build the foundation',
        happens: 'We build the landing zone, governance and security baseline in your tenant, reviewed in pull requests by your engineers.',
        get: 'A baseline your team has reviewed and keeps.',
      },
      {
        when: 'After the Sprint',
        title: 'Move and cut over',
        happens: 'We migrate workloads in the agreed order, rehearse each cutover and stay through stabilization.',
        get: 'Cutover and rollback plans your team has seen.',
      },
      {
        when: 'At the close',
        title: 'Hand over',
        happens: 'We finish with a handover session. Everything is already in your repos and tenant.',
        get: 'Runbooks and decision records.',
      },
    ],
  },
  {
    path: '/microsoft-copilot-consulting',
    offerId: 'copilot-readiness',
    sampleAnchor: 'ai-go-no-go',
    steps: [
      {
        when: 'Start of the review',
        title: 'Review the tenant',
        happens: 'We read your permissions, sharing links, labels and content boundaries with your admins.',
        get: 'A list of what Copilot would expose today.',
      },
      {
        when: 'During the review',
        title: 'Set the guardrails',
        happens: 'We agree on label rules, acceptable use and who can see what, and we fix the highest-risk oversharing with your team.',
        get: 'Written label, access and acceptable-use rules.',
      },
      {
        when: 'Close of the review',
        title: 'Plan the pilot',
        happens: 'We choose the roles, champions and tasks for a small first group and decide how time saved will be measured.',
        get: 'A pilot plan for named roles.',
      },
      {
        when: 'After the review',
        title: 'Hand it over',
        happens: 'We finish with a handover session so your admins run the rollout themselves.',
        get: 'Runbooks and architecture decision records.',
      },
    ],
  },
  {
    path: '/ai-agent-development-azure',
    offerId: 'production-pilot',
    sampleAnchor: 'ai-go-no-go',
    steps: [
      {
        when: 'Week 1',
        title: 'Pick one workflow and set guardrails',
        happens:
          'We choose a single task with clear input, output and a way to tell whether it worked, then decide which tools and data the agent may use and where a person must approve. If an ordinary app flow solves it faster, we say so.',
        get: 'Written scope, guardrails and evaluation measures.',
      },
      {
        when: 'Weeks 2–4',
        title: 'Build and evaluate',
        happens: 'We build in your repos and run the agent against real examples, measuring accuracy and failure cases as we go.',
        get: 'A working workflow with test results you can rerun.',
      },
      {
        when: 'Weeks 4–6',
        title: 'Decide and hand over',
        happens: 'We run it in production with human approval on risky steps, review the results together and hand over to your engineers.',
        get: 'A go or no-go decision, code, runbooks and a handover session.',
      },
    ],
  },
  {
    path: '/dotnet-modernization',
    offerId: 'diagnostic-sprint',
    sampleAnchor: 'migration-readiness',
    steps: [
      {
        when: 'Week 1',
        title: 'Read the code',
        happens: 'We review framework versions, dependencies, integrations and hosting.',
        get: 'A written view of what is risky and what is only old.',
      },
      {
        when: 'Week 2',
        title: 'Pick the path',
        happens:
          'Upgrade in place, extract services, rewrite one part or replatform with little code change. We recommend one and say why.',
        get: 'An architecture and risk review and a scoped and priced next step.',
      },
      {
        when: 'After the Sprint',
        title: 'Prove it on one slice',
        happens: 'We modernize a single module end to end and deploy it through the new pipeline before we scale out.',
        get: 'A working slice your team reviews.',
      },
      {
        when: 'After the Sprint',
        title: 'Scale and hand over',
        happens: 'We work through the remaining modules in priority order.',
        get: 'Documentation and the pipeline, handed over.',
      },
    ],
  },
  {
    path: '/for-ministries',
    offerId: 'diagnostic-sprint',
    sampleAnchor: 'cost-review',
    steps: [
      {
        when: 'Week 1',
        title: 'Listen to the mission',
        happens: 'We learn how your staff and volunteers work, which tools they use and where work gets dropped.',
        get: 'Current-state findings in plain language.',
      },
      {
        when: 'Week 1',
        title: 'Review and secure',
        happens: 'We review your Microsoft setup, check the basics of access and backups, and rank what to fix first.',
        get: 'A ranked list of fixes.',
      },
      {
        when: 'Week 2',
        title: 'Scope the first fix',
        happens: 'We scope and price the highest-value fix in your own tenant and repos.',
        get: 'A next step your leadership can decide on.',
      },
      {
        when: 'At the close',
        title: 'Hand it over',
        happens: 'We walk your staff or volunteers through the result, and you own it.',
        get: 'Runbooks, architecture decision records and a handover session.',
      },
    ],
  },
  {
    path: '/azure-cost-optimization',
    offerId: 'azure-cost-review',
    sampleAnchor: 'cost-review',
    steps: [
      {
        when: 'Start of the review',
        title: 'Get read access',
        happens: 'You grant read-only access to the subscriptions in scope. We change nothing in your environment during the review.',
        get: 'An agreed scope.',
      },
      {
        when: 'During the review',
        title: 'Analyze the spend',
        happens: 'We trace cost to workloads and owners, check utilization, and flag orphaned and duplicated resources.',
        get: 'A spend analysis.',
      },
      {
        when: 'During the review',
        title: 'Rank and plan',
        happens: 'We rank findings by savings against effort and risk, then write the plan.',
        get: 'Ranked waste findings and a cost-control plan with owners.',
      },
      {
        when: 'Close of the review',
        title: 'Review together',
        happens: 'We walk your team through the findings and agree who owns each fix.',
        get: 'A named owner for each fix.',
      },
    ],
  },
];

export const engagementFor = (path: string): Engagement | undefined => engagements.find((e) => e.path === path);
