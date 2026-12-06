import PageHero from '../components/PageHero';
import type { TopicId } from '../site/contactContract';
import FaqSection from '../components/FaqSection';
import { faqsByPath } from '../content/faqs';
import { PageSection, PillarCTA, RoadmapFit, TwoColumnList } from './PageComponents';

const TOPIC: TopicId = 'ministries';
const CONTACT_HREF = `/contact?topic=${TOPIC}`;

export const ForMinistriesPage = () => (
  <>
    <PageHero image="/images/services/for-ministries.webp" eyebrow="Faith-based organizations" title="Technology consulting for ministries that values stewardship, trust, and practical excellence." description="King David Consulting LLC helps ministries use Microsoft technology responsibly, improve operational efficiency, and explore AI in a way that supports mission, people, and long-term stewardship." primaryAction={{ label: 'Contact us', href: CONTACT_HREF }} secondaryAction={{ label: 'Schedule a Stewardship Technology Review', href: CONTACT_HREF, variant: 'secondary' }} />
    <RoadmapFit path="/for-ministries" />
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
    <FaqSection faqs={faqsByPath['/for-ministries']} />
    <PillarCTA title="Schedule a Stewardship Technology Review" description="If your ministry needs clearer systems, safer automation, or a more practical Microsoft strategy, start with a stewardship review." primaryAction={{ label: 'Contact us', href: CONTACT_HREF }} secondaryAction={{ label: 'Schedule a Stewardship Technology Review', href: CONTACT_HREF }} />
  </>
);