import { SKILLS_REPO_URL } from './company';

export type AgentKitHero = {
  headline: string;
  subhead: string;
  cta: string;
};

export type AgentKitOffer = {
  title: string;
  outcome: string;
  price: string;
};

export type AgentKitThankYou = {
  title: string;
  body: string;
  meanwhile: {
    lead: string;
    linkText: string;
    href: string;
  };
};

export type AgentKitFormIntro = {
  heading: string;
  note: string;
};

export const AGENT_KIT_HERO: AgentKitHero = {
  headline: 'Ship features with AI agents, with guardrails your team trusts.',
  subhead:
    'King David Consulting LLC installs and tunes agent-kit in your repo, so your team gets a working orchestrator, worker and evaluator loop in 2–3 weeks.',
  cta: 'Join the waitlist',
};

export const AGENT_KIT_PROOF: readonly [string, string, string] = [
  '21M+ NuGet downloads',
  'fin-app: 45 signed releases in 3 weeks',
  'Works with Claude Code, Cursor, Copilot and Codex',
];

const PRICE_ON_CALL = 'Pricing shared on the call';

export const AGENT_KIT_OFFERS: readonly AgentKitOffer[] = [
  {
    title: 'Adoption Sprint',
    outcome: 'The agent-kit installed and tuned in your repo with CI evaluator gates and a working /feature loop in 2–3 weeks',
    price: PRICE_ON_CALL,
  },
  {
    title: 'Team support',
    outcome: 'Upgrade help across agent-kit releases, private Q&A and response SLAs',
    price: PRICE_ON_CALL,
  },
  {
    title: 'Workshops',
    outcome: 'Half-day or full-day hands-on training for your engineers',
    price: PRICE_ON_CALL,
  },
];

export const AGENT_KIT_MINISTRY = 'Churches and nonprofits: ask about donated and discounted engagements.';

export const AGENT_KIT_NEXT_STEPS = 'We review every entry within 2 business days. Good fits get a link to book a 30-minute call.';

export const AGENT_KIT_THANK_YOU: AgentKitThankYou = {
  title: 'You’re on the list.',
  body: 'Watch for a confirmation email from King David Consulting.',
  meanwhile: {
    lead: 'In the meantime,',
    linkText: 'install kdcllc/skills for free',
    href: SKILLS_REPO_URL,
  },
};

export const AGENT_KIT_FORM_INTRO: AgentKitFormIntro = {
  heading: 'Join the Agent Kit waitlist',
  note: 'Takes under a minute.',
};
