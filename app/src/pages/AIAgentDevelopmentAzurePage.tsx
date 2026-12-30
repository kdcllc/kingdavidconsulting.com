import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import EngagementWalkthrough from '../components/EngagementWalkthrough';
import RelatedPosts from '../components/RelatedPosts';
import type { TopicId } from '../site/contactContract';
import FaqSection from '../components/FaqSection';
import OssProof from '../components/OssProof';
import { faqsByPath } from '../content/faqs';
import { RESPONSE_PROMISE } from '../content/offers';
import { AI_STACK_LINE } from '../content/stack';
import { FitList, OfferCallout, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const TOPIC: TopicId = 'ai-agents';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;

const deliverables = [
  'One working agent workflow running in your Azure tenant, in your repos, connected to the real systems it needs.',
  'Model and orchestration choices across Azure OpenAI and other models, built in Python or .NET on the agent framework that fits, with MCP tool connections where they fit.',
  'Grounding and retrieval design, so answers come from your documents and data and not from guesswork.',
  'Evaluation and test measures that show whether the workflow works, run against real examples.',
  'Human approval points for higher-risk actions, plus logging and observability so every action can be traced.',
  'A go/no-go decision, runbooks and architecture decision records, and a handover session.',
];

export const AIAgentDevelopmentAzurePage = () => (
  <>
    <PageHero
      image="/images/services/ai-agent-development-azure.webp"
      eyebrow="Agentic AI"
      title="Azure AI agent development with a clear go or no-go."
      description="We build an AI agent that connects to your real systems, keeps a person in the loop where it matters, and proves itself with evaluation measures before you decide to scale it."
      primaryAction={{ label: 'Talk to us about an agent pilot', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See Production Pilot pricing', href: '/pricing#production-pilot', variant: 'secondary' }}
    />
    <PageSection
      kicker="Problems we fix"
      title="Why agent projects stall"
      description="Most agent demos work once. Production is the hard part."
    >
      <TwoColumnList
        leftTitle="What we see"
        rightTitle="What changes"
        leftItems={[
          'A demo impresses, then nobody can say how accurate it is',
          'The agent can call tools, but nobody decided what it must never do',
          'Support triage, document handling and back-office routing still run on manual follow-up',
          'Nobody can trace why the agent took an action',
        ]}
        rightItems={[
          'Evaluation measures report accuracy on real examples',
          'Tool access, data access and approval points are written down and enforced',
          'One of those workflows runs in production with a person approving risky steps',
          'Logs and traces explain each action and flag drift or misuse',
        ]}
      />
    </PageSection>
    <PageSection kicker="Fit" title="Is this for you?">
      <FitList
        forYou={[
          'You have one structured workflow with a clear input and output',
          'The task needs to read data or call tools, not only write text',
          'You can name someone who would review the agent before final action',
          'You want proof in production, not a slide deck',
        ]}
        notForYou={[
          'You need simple content generation, which a prompt can handle',
          'The task has no clear success criteria',
          'A standard app flow would solve it faster and more cheaply',
        ]}
      />
    </PageSection>
    <PageSection
      kicker="Deliverables"
      title="What we build and hand over"
      description="The work happens in your repos and your Azure tenant, and you own it once invoices are paid."
    >
      <div className="pillar-grid">
        {deliverables.map((item) => (
          <article key={item} className="pillar-card">
            <p>{item}</p>
          </article>
        ))}
      </div>
    </PageSection>
    <PageSection
      kicker="Platform"
      title="Frameworks, models and MCP"
      description={`We choose between a single-agent assistant, a multi-agent design and an MCP tool-connected agent based on the workflow, not on fashion. We plan integration with Azure services and Microsoft Fabric where your data lives there. ${AI_STACK_LINE}`}
    >
      <p className="section-description">
        Prompt and tool orchestration, grounding and retrieval, safety boundaries and observability are designed together, because they
        decide whether the pilot can be trusted.
      </p>
    </PageSection>
    <OssProof />
    <EngagementWalkthrough path="/ai-agent-development-azure" />
    <PageSection kicker="Starting point" title="Where to start">
      <OfferCallout offerId="production-pilot" />
    </PageSection>
    <PageSection
      kicker="Related"
      title="Related services"
      description="Agents and assistants solve different problems, and many teams need both."
    >
      <p className="section-description">
        Compare with <Link to="/microsoft-copilot-consulting">Microsoft Copilot consulting</Link> for rollouts built on Microsoft 365
        Copilot, or place the work on our <Link to="/ai-strategy-roadmap">AI strategy roadmap</Link>. If the agent has to work with an older
        application, see <Link to="/dotnet-modernization">.NET modernization services</Link>.
      </p>
    </PageSection>
    <RelatedPosts path="/ai-agent-development-azure" />
    <FaqSection faqs={faqsByPath['/ai-agent-development-azure']} />
    <PillarCTA
      title="Start with a Production Pilot"
      description={`Describe the workflow through the contact form and we will tell you whether it suits an agent. ${RESPONSE_PROMISE}`}
      primaryAction={{ label: 'Talk to us about an agent pilot', href: CONTACT_HREF }}
      secondaryAction={{ label: 'See pricing', href: '/pricing' }}
    />
  </>
);
