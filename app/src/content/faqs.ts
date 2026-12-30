import type { Faq } from '../site/types';
import { fdeFaqs } from './fde';
import { CAPACITY_LINE, ENGAGEMENT_TERMS, getOffer, RESPONSE_PROMISE, STEWARDSHIP_RATE } from './offers';
import { partnerFaqs } from './partners';

const sprint = getOffer('diagnostic-sprint');
const copilotReview = getOffer('copilot-readiness');
const costReview = getOffer('azure-cost-review');
const pilot = getOffer('production-pilot');
const embedded = getOffer('embedded-engineer');
const advisory = getOffer('advisory');

const termDetail = (id: (typeof ENGAGEMENT_TERMS)[number]['id']) => {
  const term = ENGAGEMENT_TERMS.find((t) => t.id === id);
  if (!term) throw new Error(`Unknown engagement term: ${id}`);
  return term.detail;
};

export const faqsByPath: Record<string, Faq[]> = {
  '/': [
    {
      question: 'What does "forward-deployed engineering" (FDE) mean here?',
      answer:
        'It means senior engineers work inside your repos, standups and Azure tenant, build and deploy, then hand everything over. We do this for businesses and for ministries and faith-based nonprofits. Leaders who want shipped systems rather than slideware can send us a message through the contact form.',
    },
    {
      question: 'What happens if the engineer is unavailable?',
      answer:
        'You own the repos, runbooks and architecture decision records, and every engagement ends with a handover session, so your team is never stuck waiting on us. Send us a message through the contact form if you want to talk through continuity for your team.',
    },
    {
      question: 'How much does it cost to start?',
      answer: `Teams can start with the Diagnostic Sprint (${sprint.startingPrice}, ${sprint.duration}) or a Production Pilot (${pilot.startingPrice}, ${pilot.duration}). The pricing page shows what changes the price.`,
    },
    {
      question: 'Will we be locked in to a vendor?',
      answer:
        'No. We are vendor-neutral and do not resell licenses or take vendor referral fees, and your team owns the code, IP and documentation once invoices are paid. Send us a message through the contact form if procurement needs more detail.',
    },
    {
      question: 'Do ministries and nonprofits get a rate?',
      answer: `Yes. ${STEWARDSHIP_RATE} Ministries and nonprofits can send us a message through the contact form, and we also check which Microsoft nonprofit grants and discounts you qualify for.`,
    },
    {
      question: 'Will the engineers on the first call be the ones who build?',
      answer: `${CAPACITY_LINE} Teams can send us a message through the contact form to start. ${RESPONSE_PROMISE}`,
    },
  ],
  '/forward-deployed-engineer': fdeFaqs,
  '/for-microsoft-partners': partnerFaqs,
  '/services': [
    {
      question: 'What do you actually do?',
      answer:
        'We provide senior Azure and AI engineers who embed with your team and ship production systems in .NET, Python, Rust or TypeScript, across six service areas. Leaders can pick the closest match or send us a message through the contact form.',
    },
    {
      question: 'How do we choose where to start?',
      answer: `Teams that are unsure should start with the Diagnostic Sprint (${sprint.startingPrice}, ${sprint.duration}), which ends with a scoped and priced next step. The pricing page lists the other starting offers.`,
    },
    {
      question: 'Are these fixed packages or tailored work?',
      answer:
        'Each offer has a starting price and a defined shape, and scope, systems, data and team size set the final price. Organizations can see every starting price on the pricing page.',
    },
    {
      question: 'Do you only work on AI?',
      answer:
        'No. Azure platform work, application engineering and AI sit side by side, and we stay vendor-neutral across all of it. Teams can send us a message through the contact form to describe the system they need help with.',
    },
    {
      question: 'Who typically hires you?',
      answer:
        'CTOs, engineering managers and IT directors at Microsoft-oriented small and mid-sized teams, plus ministries and faith-based nonprofits at the stewardship rate, anywhere in the world. Send us a message through the contact form to confirm fit.',
    },
    {
      question: 'Do you only work in .NET?',
      answer:
        'No. We ship in .NET, Python, Rust and TypeScript, and the language follows your codebase and the problem. Teams can send us a message through the contact form to tell us what they run.',
    },
  ],
  '/pricing': [
    {
      question: 'Why are prices "from" prices, and what changes them?',
      answer: `Each price is a starting point, because scope, the number of systems, the data involved and team size change the work. Teams get a scoped and priced next step from the Diagnostic Sprint (${sprint.startingPrice}), and the contact form is the way to start one.`,
    },
    {
      question: 'Is the Azure Cost Review fee credited?',
      answer: `Yes. The Azure Cost Review (${costReview.startingPrice}) fee is credited toward follow-on work, so teams that continue with us do not pay for the review twice. Send us a message through the contact form to start one.`,
    },
    {
      question: 'How do retainers end?',
      answer: `${termDetail('exit')} The Embedded Engineer is ${embedded.startingPrice} (${embedded.duration}), and Advisory is ${advisory.startingPrice}, billed ${advisory.duration.toLowerCase()}. Teams can send us a message through the contact form to talk through terms.`,
    },
    {
      question: 'Who owns the work?',
      answer: `${termDetail('ownership')} ${termDetail('handover')} Send us a message through the contact form if your team needs this in a contract.`,
    },
    {
      question: 'Do ministries and nonprofits get a rate?',
      answer: `Yes. ${STEWARDSHIP_RATE} Ministries and nonprofits can send us a message through the contact form, and we check which Microsoft nonprofit grants and discounts apply.`,
    },
  ],
  '/work': [
    {
      question: 'Why are there no named client case studies or outcome numbers yet?',
      answer:
        'We do not publish case studies or results that we cannot verify, so this page shows only what teams can inspect today: what our embedded engineers deliver, our open-source projects on GitHub, the ministries we have served, and logos from previous client engagements and related delivery experience. Teams who want to see how we work can start with the Diagnostic Sprint.',
    },
    {
      question: 'What is kdcllc/skills and how do we inspect it?',
      answer:
        'It is a set of MIT-licensed Agent Skills in the open SKILL.md format, validated in CI and installed with npx skills add kdcllc/skills. Teams can read every skill on GitHub before they send us a message through the contact form.',
    },
    {
      question: 'Can we talk to the engineers before starting?',
      answer: `Yes. ${CAPACITY_LINE} Teams can send us a message through the contact form, and ${RESPONSE_PROMISE.charAt(0).toLowerCase()}${RESPONSE_PROMISE.slice(1)}`,
    },
    {
      question: 'What do we have at the end of an engagement?',
      answer:
        'Your team has the code in your own repos, plus runbooks, architecture decision records and a handover session. Organizations that want to see the shape of this first can begin with the Diagnostic Sprint.',
    },
  ],
  '/ai-strategy-roadmap': [
    {
      question: 'What is the AI strategy roadmap?',
      answer:
        'It is a free self-assessment framework for leaders who want a sequenced plan rather than disconnected AI experiments. It places an organization on five readiness stages, Exploring, Planning, Implementing, Scaling and Realizing, across five value drivers. Take the self-check below, or send us a message through the contact form.',
    },
    {
      question: 'Where does the framework come from?',
      answer:
        'The stage and driver names follow the AI Strategy Roadmap published by Microsoft, which we cite on this page, and are meant for organizations that want a shared vocabulary. We explain it in our own words, and you can send us a message to see how it fits you.',
    },
    {
      question: 'How does the stage self-check work?',
      answer:
        'It is for any team or leader: tick the statements that sound like your organization, and the page suggests the stage that fits best and a next step. It runs in your browser and sends nothing anywhere, and the contact form is the way to confirm the result with us.',
    },
    {
      question: 'What happens after we know our stage?',
      answer: `Organizations at any stage can book a Diagnostic Sprint (${sprint.startingPrice}, ${sprint.duration}), which turns the result into a scoped and priced next step. Send us a message through the contact form to start.`,
    },
  ],
  '/contact': [
    {
      question: 'How does the contact form work?',
      answer: `Leaders and teams can send us a message through the contact form with their name, email, a topic and a short note. ${RESPONSE_PROMISE}`,
    },
    {
      question: 'What should we include in our message?',
      answer: `Organizations only need a few sentences on the outcome they want, the systems or data involved, and any deadline or budget range. Send us a message through the contact form and we will suggest a next step, such as the Diagnostic Sprint (${sprint.startingPrice}).`,
    },
    {
      question: 'Is there an email address we can write to instead?',
      answer: `No. For leaders and teams the contact form is the only channel, and we do not publish an email address, so send us a message there. ${RESPONSE_PROMISE}`,
    },
    {
      question: 'What happens after we reply?',
      answer: `${RESPONSE_PROMISE} Teams then have a short call with us to confirm fit and scope, followed by a written proposal with scope and price for the entry offer. Send us a message through the contact form to start.`,
    },
  ],
  '/azure-migration-modernization': [
    {
      question: 'Do we have to move everything to Azure at once?',
      answer:
        'No. We sequence workloads by risk and value, so a small first move can be running in production while the rest of the estate waits its turn. Send us a message through the contact form with the workload you are most worried about.',
    },
    {
      question: 'Will a migration disrupt production?',
      answer:
        'We plan cutovers, rollback paths and monitoring before anything moves, and we work in your Azure tenant and repos so your team sees every change. The Diagnostic Sprint is the usual place to agree that plan.',
    },
    {
      question: 'Can you work in our existing Azure tenant and subscriptions?',
      answer:
        'Yes. Work happens in your repos and your Azure and Microsoft 365 tenant, and you own the code, IP and documentation once invoices are paid.',
    },
    {
      question: 'Can you help in regulated environments?',
      answer:
        'Yes. The work is structured around governance, access control, auditability and practical delivery choices that matter in regulated environments, and we leave runbooks and architecture decision records behind.',
    },
  ],
  '/microsoft-copilot-consulting': [
    {
      question: 'Do we need to clean up permissions first?',
      answer: `Usually, at least for the sites and groups Copilot will read, because it surfaces whatever a user can already open. The Copilot Readiness Review (${copilotReview.startingPrice}) finds oversharing and sets guardrails before rollout.`,
    },
    {
      question: 'Can we pilot with a few roles before a wide rollout?',
      answer:
        'Yes. The review ends with a pilot plan for named roles, so you can test value and risk with a small group before licensing everyone.',
    },
    {
      question: 'Do you resell Copilot licenses?',
      answer:
        'No. We do not resell licenses or take vendor referral fees, so our advice on what to buy and for whom has nothing riding on it.',
    },
    {
      question: 'Do you provide training and adoption support?',
      answer:
        'Yes, where it helps a pilot succeed. We focus on the named roles in the pilot plan so use moves beyond initial access and can be measured.',
    },
  ],
  '/ai-agent-development-azure': [
    {
      question: 'How do we know the pilot works before scaling?',
      answer: `A Production Pilot (${pilot.startingPrice}, ${pilot.duration}) puts one workflow in production with evaluation and test measures agreed up front. It ends with a go or no-go decision, so scaling is a choice made on evidence.`,
    },
    {
      question: 'What is the difference between an AI agent and a chatbot?',
      answer:
        'An AI agent carries out a workflow, connects to tools and makes decisions within guardrails, while a chatbot is usually limited to conversation.',
    },
    {
      question: 'Which frameworks and models do you use?',
      answer:
        'Whatever fits your architecture. We build in Python or .NET on Microsoft Agent Framework, Semantic Kernel, LangGraph, the OpenAI Agents SDK or the Claude Agent SDK, with MCP for tool access, and we stay vendor-neutral across models.',
    },
    {
      question: 'What if the pilot ends in a no-go?',
      answer:
        'Then you stop having spent a pilot rather than a platform, and you keep the code, the evaluation results and the documentation of what was learned.',
    },
  ],
  '/dotnet-modernization': [
    {
      question: 'Should every .NET Framework app be rewritten?',
      answer:
        'No. Some systems are better upgraded in place, some refactored incrementally and some re-architected, and the right path depends on risk and business value.',
    },
    {
      question: 'Can we keep shipping features while you modernize?',
      answer:
        'Yes. We favor incremental changes behind your existing release process, working inside your repos and standups, so the application keeps delivering while it changes.',
    },
    {
      question: 'Will our build and release process change?',
      answer:
        'Often for the better. Pipelines, testing and release controls are part of a successful modernization, and we update them in your repos with your team.',
    },
    {
      question: 'Who maintains it after you leave?',
      answer:
        'Your team. Every engagement ends with runbooks, architecture decision records and a handover session, and you own the code throughout.',
    },
  ],
  '/for-ministries': [
    {
      question: 'Can volunteers maintain what you build?',
      answer:
        'We design for that. We favor managed Azure and Microsoft 365 services and plain documentation, and every engagement ends with runbooks and a handover session so staff and volunteers are not dependent on us.',
    },
    {
      question: 'Which organizations get the stewardship rate?',
      answer: `${STEWARDSHIP_RATE} It applies to the same embedded engineering we do for any client.`,
    },
    {
      question: 'Do you handle Microsoft nonprofit grants and discounts?',
      answer:
        'We check which Microsoft nonprofit grants and discounts you qualify for and build them into the plan. We do not quote grant amounts, because they change.',
    },
    {
      question: 'How do you approach AI for ministries?',
      answer:
        'With clear guardrails and use cases that reduce administrative burden without replacing pastoral judgment or human accountability.',
    },
  ],
  '/azure-cost-optimization': [
    {
      question: 'Will cost cuts hurt reliability?',
      answer:
        'Not if savings are tied to how each workload behaves. Findings are ranked by savings and checked against operational needs before anything is switched off or resized.',
    },
    {
      question: 'Is the review fee credited?',
      answer: `Yes. The Azure Cost Review (${costReview.startingPrice}) fee is credited toward follow-on work, so a review that leads to implementation is not paid for twice.`,
    },
    {
      question: 'Is this a one-time review or an ongoing service?',
      answer: `It can be either. Many teams start with the review and move to Advisory (${advisory.startingPrice}) for ongoing cost and architecture guidance.`,
    },
    {
      question: 'Why do Azure costs keep growing?',
      answer:
        'Resources are left running, environments are overprovisioned, governance is weak, or usage grows without review. The review produces a cost-control plan so growth is deliberate.',
    },
  ],
};
