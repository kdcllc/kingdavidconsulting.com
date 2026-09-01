import PageHero from '../components/PageHero';
import { contactDrafts } from '../utils/contactDrafts';
import { buildFaqJsonLd, buildServiceJsonLd, SeoHead } from '../utils/seo';
import { FAQList, PageSection, PillarCTA, TwoColumnList } from './PageComponents';

const faqs = [
  { question: 'Do you work with churches and Christian nonprofits?', answer: 'Yes. The consulting approach is designed to support churches, ministries, Messianic congregations, Christian nonprofits, and faith-based schools with practical technology stewardship.' },
  { question: 'How do you approach AI for ministries?', answer: 'The focus is on responsible use, clear guardrails, and use cases that reduce administrative burden without replacing pastoral judgment or human accountability.' },
  { question: 'Can you help with donor and volunteer workflows?', answer: 'Yes. Workflow design often includes communications, scheduling, intake, follow-up, and internal coordination between staff and volunteers.' },
  { question: 'Do you offer nonprofit technology consulting?', answer: 'Yes. Engagements can include assessments, modernization planning, automation opportunities, and Microsoft platform guidance for nonprofit operations.' },
];

const jsonLd = [
  buildServiceJsonLd(
    'Technology Consulting for Ministries',
    'Technology consulting for ministries, churches, and faith-based nonprofits focused on stewardship, responsible AI, automation, and operational efficiency.',
    '/for-ministries',
  ),
  buildFaqJsonLd('Technology Consulting for Ministries', faqs),
];

export const ForMinistriesPage = () => (
  <>
    <SeoHead title="Technology Consulting for Ministries" description="Technology consulting for ministries and faith-based organizations focused on stewardship, responsible AI, Microsoft nonprofit benefits, and workflow automation." canonicalPath="/for-ministries" openGraphTitle="Technology Consulting for Ministries" openGraphDescription="Support churches, ministries, and faith-based organizations with responsible technology stewardship and practical automation." jsonLd={jsonLd} />
    <PageHero eyebrow="Faith-based organizations" title="Technology consulting for ministries that values stewardship, trust, and practical excellence." description="King David Consulting LLC helps ministries use Microsoft technology responsibly, improve operational efficiency, and explore AI in a way that supports mission, people, and long-term stewardship." primaryAction={{ label: 'Schedule a Stewardship Technology Review', href: contactDrafts.ministries }} secondaryAction={{ label: 'Visit the Contact page', href: '/contact', variant: 'secondary' }} />
    <PageSection kicker="Stewardship" title="Technology stewardship" description="For ministries, technology decisions should protect trust, respect donor intent, and support the people doing the work.">
      <TwoColumnList leftTitle="Stewardship principles" rightTitle="Practical outcomes" leftItems={['Use technology intentionally and responsibly', 'Avoid complexity that does not serve the mission', 'Protect data, records, and communication channels', 'Choose tools that staff and volunteers can actually use']} rightItems={['Lower friction for staff and volunteer coordination', 'Better visibility into operational work', 'Cleaner donor and contact processes', 'More dependable systems with clearer ownership']} />
    </PageSection>
    <PageSection kicker="Challenges" title="Common ministry challenges" description="Many ministries deal with lean staffing, fragmented tools, and systems that grew one need at a time.">
      <div className="pillar-grid">{['Disconnected communication and tracking tools', 'Volunteer coordination that depends on manual follow-up', 'Data spread across spreadsheets and inconsistent systems', 'Technology choices that lack a supportable operating model'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Microsoft" title="Microsoft nonprofit benefits" description="When the stack fits, Microsoft tools can provide a dependable foundation for email, collaboration, automation, and governance.">
      <div className="pillar-grid">{['Microsoft 365 collaboration and communication tools', 'Azure services for secure infrastructure and automation', 'Familiar administration patterns for IT volunteers and staff', 'A foundation that can support future AI use responsibly'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="AI" title="AI and automation opportunities" description="AI should reduce routine burden, not increase noise. Good use cases are bounded, reviewable, and helpful to the people doing the ministry work.">
      <div className="pillar-grid">{['Drafting and summarizing communications', 'Organizing intake and follow-up tasks', 'Searching internal knowledge faster', 'Automating repetitive admin workflows with oversight'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Workflows" title="Donor and volunteer workflows" description="Reliable workflows help ministries keep commitments, reduce duplication, and maintain a respectful experience for the people they serve.">
      <div className="pillar-grid">{['Volunteer scheduling and reminders', 'Donor and contact intake workflows', 'Event registration and follow-up', 'Internal handoffs between staff and ministry teams'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="Assessment" title="Ministry technology assessment" description="An assessment helps identify what to simplify, what to secure, and what to automate next.">
      <div className="pillar-grid">{['Current tools and process review', 'Governance and ownership mapping', 'Automation opportunity prioritization', 'Practical next-step recommendations'].map((item) => <article key={item} className="pillar-card"><p>{item}</p></article>)}</div>
    </PageSection>
    <PageSection kicker="FAQ" title="Frequently asked questions" description="Common questions from churches and faith-based nonprofits exploring technology consulting.">
      <FAQList items={faqs} />
    </PageSection>
    <PillarCTA title="Schedule a Stewardship Technology Review" description="If your ministry needs clearer systems, safer automation, or a more practical Microsoft strategy, start with a stewardship review." primaryAction={{ label: 'Schedule a Stewardship Technology Review', href: contactDrafts.ministries }} secondaryAction={{ label: 'Explore Azure migration services', href: '/azure-migration-modernization' }} />
  </>
);