import type { Faq } from '../site/types';

export const faqsByPath: Record<string, Faq[]> = {
  '/azure-migration-modernization': [
    {
      question: 'What does an Azure modernization engagement include?',
      answer:
        'Engagements begin with the current environment, business priorities, and delivery constraints. The work can then cover modernization sequencing, architecture, governance, cost control, security, and the data foundation for AI.',
    },
    {
      question: 'How does an Azure migration engagement start?',
      answer:
        'Engagements typically begin with an assessment of your current environment, then move into migration priorities, cost controls, security posture, architecture options, and an implementation plan.',
    },
    {
      question: 'Can you help with healthcare or regulated environments?',
      answer:
        'Yes. The work is structured around governance, access control, auditability, and practical delivery choices that matter in regulated environments.',
    },
    {
      question: 'Do you also advise on Azure AI adoption?',
      answer:
        'Yes. Azure consulting can include responsible AI integration, particularly where AI needs to fit into a broader modernization or automation plan.',
    },
  ],
  '/microsoft-copilot-consulting': [
    {
      question: 'Why do Microsoft Copilot rollouts fail?',
      answer: 'Most failures come from poor readiness, weak governance, missing enablement, or trying to launch without a defined business use case.',
    },
    {
      question: 'Do you help with Microsoft 365 Copilot readiness?',
      answer: 'Yes. The work includes readiness assessment, use case prioritization, governance review, and rollout planning for Microsoft 365 environments.',
    },
    {
      question: 'Do you provide training and adoption support?',
      answer: 'Yes. Training and enablement are part of the adoption strategy so the rollout moves beyond initial access and into measurable use.',
    },
    {
      question: 'Can you help with AI productivity planning?',
      answer: 'Yes. The goal is to identify where Copilot can reduce friction in daily work and where other automation patterns may be a better fit.',
    },
  ],
  '/ai-agent-development-azure': [
    { question: 'What is the difference between an AI agent and a chatbot?', answer: 'An AI agent is designed to carry out a workflow, connect to tools, and make decisions within guardrails. A chatbot is usually limited to conversation.' },
    { question: 'Do you build with Microsoft Agent Framework?', answer: 'Yes. Microsoft Agent Framework is part of the delivery approach when it fits the target architecture and operating model.' },
    { question: 'Can you work with MCP and multi-agent systems?', answer: 'Yes. The work can include MCP-based tool access, multi-agent orchestration patterns, and integration planning with Microsoft Fabric or Azure OpenAI.' },
    { question: 'What does an AI agent pilot include?', answer: 'A pilot usually includes use case definition, architecture selection, tool integration, guardrails, logging, and a testable success criterion.' },
  ],
  '/dotnet-modernization': [
    { question: 'Should every .NET Framework app be rewritten?', answer: 'No. Some systems are better upgraded in place, some are refactored incrementally, and some benefit from a re-architecture. The right path depends on risk and business value.' },
    { question: 'Do you help with legacy .NET migration planning?', answer: 'Yes. Modernization engagements begin with assessment, dependency mapping, and strategy selection before implementation work starts.' },
    { question: 'Can modernization include DevOps changes?', answer: 'Yes. Build pipelines, deployment processes, testing, and release controls are often part of a successful modernization roadmap.' },
    { question: 'Do you modernize for Azure-native hosting?', answer: 'Yes. Azure-native architecture is often the target when the application benefits from managed services, better observability, and cleaner operational controls.' },
  ],
  '/for-ministries': [
    { question: 'Do you work with churches and Christian nonprofits?', answer: 'Yes. The consulting approach is designed to support churches, ministries, Messianic congregations, Christian nonprofits, and faith-based schools with practical technology stewardship.' },
    { question: 'How do you approach AI for ministries?', answer: 'The focus is on responsible use, clear guardrails, and use cases that reduce administrative burden without replacing pastoral judgment or human accountability.' },
    { question: 'Can you help with donor and volunteer workflows?', answer: 'Yes. Workflow design often includes communications, scheduling, intake, follow-up, and internal coordination between staff and volunteers.' },
    { question: 'Do you offer nonprofit technology consulting?', answer: 'Yes. Engagements can include assessments, modernization planning, automation opportunities, and Microsoft platform guidance for nonprofit operations.' },
  ],
  '/azure-cost-optimization': [
    { question: 'Why do Azure costs increase over time?', answer: 'Costs often rise because resources are left running, environments are overprovisioned, governance is weak, or usage grows without review and optimization.' },
    { question: 'Do you help reduce Azure spend without hurting reliability?', answer: 'Yes. Cost work should be tied to workload behavior, operational needs, and governance so savings do not create unnecessary risk.' },
    { question: 'Is Azure cost optimization a one-time audit or an ongoing service?', answer: 'It can be either. Many organizations start with a cost review and then move into ongoing monitoring and optimization cadences.' },
    { question: 'Can you help with Azure cost management and spend analysis?', answer: 'Yes. The engagement can include spend analysis, common waste pattern detection, governance improvements, and action-oriented recommendations.' },
  ],
  '/': [
    {
      question: 'Who is King David Consulting for?',
      answer:
        'King David Consulting works with leaders of Microsoft-, Azure-, and .NET-oriented organizations who want a practical path from AI interest to delivery. An engagement starts with a focused conversation about one business outcome, so send us a message through the contact form to begin.',
    },
    {
      question: 'What does a first engagement look like?',
      answer:
        'It is built for teams with one concrete use case in mind: a focused review of that use case, the data and platforms behind it, and the guardrails it needs. You leave with a sequenced plan, and you can send us a message through the contact form to agree the boundaries.',
    },
    {
      question: 'How do you decide where to start with AI?',
      answer:
        'This is for organizations unsure which gap to close first. We place you on a five-stage readiness path, from Exploring to Realizing, and review five drivers such as business strategy and governance. Take the self-check on the roadmap page to see where you land.',
    },
    {
      question: 'How do I start a conversation?',
      answer:
        'Any leader or team can use the contact form to send us a message about their situation, and we reply with a suggested next step. The contact form is the only way to reach us, so there is no separate address to look for.',
    },
  ],
  '/services': [
    {
      question: 'What services does King David Consulting offer?',
      answer:
        'The services are for organizations and leaders working on AI strategy, Microsoft Copilot readiness, Azure AI agents, Azure or .NET modernization, cost optimization, or ministry technology. Each engagement is mapped to the readiness stages and value drivers it supports, so send us a message through the contact form about the one closest to your situation.',
    },
    {
      question: 'How do I choose the right service?',
      answer:
        'This is for leaders who are not sure yet where AI fits. Start with the AI strategy roadmap self-check, then send us a message through the contact form and we will point you to the engagement that matches your stage.',
    },
    {
      question: 'Are engagements fixed packages or tailored?',
      answer:
        'They are tailored for teams at different readiness stages, and most begin with an assessment or a narrow pilot. You can see value before committing to a larger scope, and a message through the contact form is enough to start defining the first piece.',
    },
    {
      question: 'Who typically hires you?',
      answer:
        'Business and technology leaders at organizations, including nonprofits and ministries, who need senior guidance without a large program office. An engagement is a hands-on advisory relationship, and the contact form is the way to confirm fit.',
    },
  ],
  '/ai-strategy-roadmap': [
    {
      question: 'What is the AI strategy roadmap?',
      answer:
        'It is for leaders who want a sequenced plan rather than disconnected AI experiments. We use it to place an organization on five readiness stages, Exploring, Planning, Implementing, Scaling, and Realizing, across five value drivers. Engagements follow that sequence, and you can start with the self-check or send us a message through the contact form.',
    },
    {
      question: 'Where does the framework come from?',
      answer:
        'The stage and driver names follow the AI Strategy Roadmap published by Microsoft, which we cite on this page, and are meant for organizations that want a shared vocabulary. Our engagements apply it in our own words, and you can send us a message to see how it fits you.',
    },
    {
      question: 'How does the stage self-check work?',
      answer:
        'It is for any team or leader: tick the statements that sound like your organization, and the page suggests the stage that fits best and a next step. It runs in your browser and sends nothing anywhere, and the contact form is the way to confirm the result with us.',
    },
    {
      question: 'What happens after I know my stage?',
      answer:
        'Organizations at any stage agree with us on one measurable use case and the readiness gaps in its way. The engagement then covers the plan, the pilot or build, and the guardrails. To get started, send us a message through the contact form.',
    },
  ],
  '/contact': [
    {
      question: 'How does the contact form work?',
      answer:
        'Any leader or team can fill in the contact form with their name, email, a topic and a short message. You see a confirmation that your message was sent, and we reply by email with a suggested next step, so send us a message when it suits you.',
    },
    {
      question: 'What should I include in my message?',
      answer:
        'In the contact form, organizations only need a few sentences on the outcome they want, the systems or data involved, and any deadline or budget range. Mentioning the people involved in the decision helps us recommend a realistic next step, so send us a message when you are ready.',
    },
    {
      question: 'Is there an email address I can write to instead?',
      answer:
        'No, for leaders and teams the contact form is the only way to reach us, and we do not publish an email address. Send us a message describing your organization and the decision you are weighing, and we reply by email with a suggested next step.',
    },
    {
      question: 'What happens after we talk?',
      answer:
        'Teams who speak with us receive a short written recommendation on whether and how we can help, including a suggested first engagement and what it would cover. There is no pressure to proceed, and the next move is yours whenever you are ready to send us a message through the contact form.',
    },
  ],
};
