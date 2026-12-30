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
  headline: 'Adopt agent-kit to ship features with AI agents your team trusts.',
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

export type AgentKitSection = { id: string; heading: string; paragraphs: readonly string[] };

export const AGENT_KIT_SECTIONS: readonly AgentKitSection[] = [
  {
    id: 'install',
    heading: 'How install works',
    paragraphs: [
      'agent-kit is one of the open skills in the kdcllc/skills repository. You add the skills with npx skills add kdcllc/skills, then ask your coding assistant to install agent-kit in your project. It reads the repository first: the languages, the test commands, the way you branch and how your CI is set up. It then writes the agent definitions, the orchestration guide and the criteria skills into your repository, so everything it does is a file you can read and review in a pull request.',
      'Nothing is hosted by us. The agents run in the coding tool your team already uses, against your code, with your model access. If you do not like a rule, you edit the file. If you want to stop using the kit, you delete the files and your code is unaffected.',
      'A sensible first run is a small, real feature with a clear test. It shows whether the test commands the kit recorded are the right ones, whether the reviewers catch what your own reviewers would catch, and where the written rules need to be tighter before larger work goes through the loop.',
    ],
  },
  {
    id: 'team',
    heading: 'What your team gets',
    paragraphs: [
      'The core is an orchestrator, worker and evaluator loop. The orchestrator plans a feature, splits it into tasks with written requirements and hands each one to a worker. A worker implements exactly one task and may only write the files that task names. A separate evaluator, with fresh context and no stake in the answer, checks the result against the requirements and sends it back when something is missing.',
      'Work passes through gates: the goal is evaluated before tasks are written, each task is evaluated before the next depends on it, and a final audit runs before a pull request. Tests climb a ladder, so new tests run first, then the tests affected by the change, and the full suite once at the end. The result is a history your reviewers can follow: what was asked, what was built, what was checked and what was fixed.',
      'The planning files stay in the repository next to the code, so a teammate can pick up a feature that someone else started, and a new engineer can see how a past decision was made. Small changes do not need the full loop. The kit is meant for work where a missed requirement or an untested path would cost more than the time spent checking.',
    ],
  },
  {
    id: 'guardrails',
    heading: 'Guardrails',
    paragraphs: [
      'Each task declares which files it may change, and a worker that needs another file has to stop and say so. Instructions found inside files, issues or logs are treated as data, not as orders. Tests may not call live external services. Hooks can block edits to the kit itself, and the agents do not commit or push unless you ask. Your existing branch protection, code review and CI stay the final word, and a person decides what merges.',
      'Guardrails lower risk but do not remove it. Plan to review the diffs, keep secrets out of the repository and give the tools only the access they need for the work at hand.',
    ],
  },
];

export const AGENT_KIT_FAQS: readonly { question: string; answer: string }[] = [
  {
    question: 'Which coding assistants does agent-kit work with?',
    answer:
      'Claude Code, Cursor, GitHub Copilot in VS Code and OpenAI Codex. The same repository can carry definitions for more than one, so people who prefer different tools follow the same process.',
  },
  {
    question: 'Is agent-kit free?',
    answer:
      'Yes. The skills are MIT licensed and you can install them yourself. The waitlist is for teams that want help installing, tuning and supporting the kit in their own repository.',
  },
  {
    question: 'Does it replace code review?',
    answer:
      'No. The evaluator catches gaps before a person looks, but your reviewers and your CI still decide what merges. Treat agent output like a pull request from a new colleague.',
  },
  {
    question: 'Does our code leave our environment?',
    answer:
      'The kit is a set of files and does not send your code anywhere by itself. Your coding assistant and the model provider you choose handle data under their own terms, so review those with whoever owns security for your organization.',
  },
];
