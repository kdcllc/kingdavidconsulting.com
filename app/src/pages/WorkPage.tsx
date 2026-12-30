import { Link } from 'react-router-dom';
import Capabilities from '../components/Capabilities';
import Clients from '../components/Clients';
import Contact from '../components/Contact';
import FaqSection from '../components/FaqSection';
import Handover from '../components/Handover';
import MinistriesServed from '../components/MinistriesServed';
import OssProof from '../components/OssProof';
import Outcomes from '../components/Outcomes';
import PageHero from '../components/PageHero';
import { PageSection, PillarCTA } from './PageComponents';
import { faqsByPath } from '../content/faqs';

export function WorkPage() {
  return (
    <>
      <PageHero
        eyebrow="Work"
        title="Our work: open-source code and handovers you can inspect."
        description="What our embedded engineers deliver, the ministries we have served, open-source code you can read on GitHub, logos from previous client engagements, and what you keep after an engagement."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
      />
      <Capabilities />
      <MinistriesServed />
      <OssProof showRepos />
      <Outcomes />
      <Clients />
      <Handover />
      <PageSection kicker="More" title="Where to go next">
        <p className="section-description">
          Read <Link to="/about">how we work and on what terms</Link>, try <Link to="/agent-kit">agent-kit for your engineering team</Link>,
          or see <Link to="/for-microsoft-partners">delivery capacity for Microsoft partners</Link>.
        </p>
      </PageSection>
      <FaqSection faqs={faqsByPath['/work']} />
      <PillarCTA
        title="See what it costs to start."
        description="Every offer has a published starting price, a duration and a list of deliverables."
        primaryAction={{ label: 'View pricing', href: '/pricing' }}
      />
      <Contact />
    </>
  );
}
