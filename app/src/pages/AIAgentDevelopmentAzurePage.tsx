import PageHero from '../components/PageHero';
import { contactDrafts } from '../utils/contactDrafts';
import { buildFaqJsonLd, buildServiceJsonLd, SeoHead } from '../utils/seo';
import { FAQList, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const faqs = [
  { question: 'What is the difference between an AI agent and a chatbot?', answer: 'An AI agent is designed to carry out a workflow, connect to tools, and make decisions within guardrails. A chatbot is usually limited to conversation.' },
  { question: 'Do you build with Microsoft Agent Framework?', answer: 'Yes. Microsoft Agent Framework is part of the delivery approach when it fits the target architecture and operating model.' },
  { question: 'Can you work with MCP and multi-agent systems?', answer: 'Yes. The work can include MCP-based tool access, multi-agent orchestration patterns, and integration planning with Microsoft Fabric or Azure OpenAI.' },
  { question: 'What does an AI agent pilot include?', answer: 'A pilot usually includes use case definition, architecture selection, tool integration, guardrails, logging, and a testable success criterion.' },
];

const jsonLd = [
  buildServiceJsonLd(
    'Azure AI Agent Development',
    'Azure AI agent development services for businesses evaluating agentic AI, workflow automation, Azure OpenAI, and Microsoft Agent Framework.',
    '/ai-agent-development-azure',
  ),
  buildFaqJsonLd('Azure AI Agent Development', faqs),
];

export const AIAgentDevelopmentAzurePage = () => (
  <>
    <SeoHead
      title="Azure AI Agent Development"
      description="Azure AI agent development for businesses exploring agentic AI, workflow automation, Microsoft Agent Framework, Azure OpenAI, and multi-agent systems."
      canonicalPath="/ai-agent-development-azure"
      openGraphTitle="Azure AI Agent Development"
      openGraphDescription="Build practical AI agent pilots on Azure with Microsoft Agent Framework, MCP, Azure OpenAI, and observability."
      jsonLd={jsonLd}
    />
    <PageHero
      eyebrow="Agentic AI"
      title="Azure AI agent development for teams that need automation with guardrails."
      description="King David Consulting LLC helps businesses design AI agents that connect to real systems, handle practical workflows, and stay aligned with governance, observability, and human oversight."
      primaryAction={{ label: 'Discuss an AI Agent Pilot', href: contactDrafts.aiAgentDevelopment }}
      secondaryAction={{ label: 'Visit the Contact page', href: '/contact', variant: 'secondary' }}
    />
    <PageSection kicker="Definition" title="What are AI agents?" description="AI agents are systems that can reason over a task, use tools, and move work forward within defined limits. They are useful when a process needs more than a single prompt and response.">
      <TwoColumnList leftTitle="Good agent characteristics" rightTitle="Not every problem needs an agent" leftItems={['Structured workflow with clear input and output', 'Need to inspect data or call tools', 'Human review before final action', 'Repeatable work that benefits from orchestration']} rightItems={['Simple content generation requests', 'Tasks with no clear success criteria', 'Work that is faster to solve with a standard app flow', 'Use cases that do not justify system complexity']} />
    </PageSection>
    <PageSection kicker="Business value" title="Business problems AI agents solve" description="AI agents are strongest when they reduce repetitive coordination work and improve the speed and consistency of internal processes.">
      <div className="pillar-grid">{['Customer support triage and internal routing', 'Document processing and action extraction', 'Policy and knowledge assistance', 'Workflow automation across systems and teams'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Architecture" title="Agent architecture options" description="The right architecture depends on the workflow, the tool surface, and the level of control required.">
      <div className="pillar-grid">{['Single-agent assistants for bounded tasks', 'Multi-agent systems for decomposed work', 'MCP tool-connected agents for enterprise systems', 'Azure-hosted orchestration with observability and safety controls'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Platform" title="Azure OpenAI and Microsoft Agent Framework" description="Azure OpenAI provides model capability, while Microsoft Agent Framework helps structure orchestration, tools, and execution patterns where that is the right fit.">
      <div className="pillar-grid">{['Prompt and tool orchestration design', 'Grounding and retrieval decisions', 'Safety boundaries and approval points', 'Integration planning for Azure services and Microsoft Fabric'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Use cases" title="Common AI agent use cases" description="The best pilots are narrow enough to measure but valuable enough to matter to the business.">
      <div className="pillar-grid">{['Knowledge retrieval with structured next actions', 'Back-office workflow orchestration', 'Cross-system task completion with human review', 'Multi-step assistant workflows for operations teams'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Operations" title="Governance and observability" description="Agents should be measurable. That means logging, traceability, error handling, and clear escalation paths are part of the build, not an afterthought.">
      <div className="pillar-grid">{['Action logging and decision traceability', 'Human approval steps for higher-risk actions', 'Monitoring for drift, failure, and misuse', 'Policy controls for prompts, tools, and data access'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Process" title="Pilot development process" description="Pilots move fastest when the scope is narrow and the learning loop is explicit.">
      <div className="pillar-grid">{['Define the business task and success criteria', 'Assess architecture and data readiness', 'Build a pilot with tool access and guardrails', 'Validate outcomes and decide whether to scale'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="FAQ" title="Frequently asked questions" description="Questions about Azure AI agent development, orchestration, and practical delivery.">
      <FAQList items={faqs} />
    </PageSection>
    <PillarCTA title="Discuss an AI Agent Pilot" description="If you want to explore agentic AI on Azure, start with one focused use case and a delivery plan that can be validated before scale." primaryAction={{ label: 'Discuss an AI Agent Pilot', href: contactDrafts.aiAgentDevelopment }} secondaryAction={{ label: 'See Azure migration services', href: '/azure-migration-modernization' }} />
  </>
);