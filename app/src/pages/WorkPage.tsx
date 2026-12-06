import Clients from '../components/Clients';
import Contact from '../components/Contact';
import FaqSection from '../components/FaqSection';
import Handover from '../components/Handover';
import OssProof from '../components/OssProof';
import Outcomes from '../components/Outcomes';
import PageHero from '../components/PageHero';
import { PillarCTA } from './PageComponents';
import { faqsByPath } from '../content/faqs';

export function WorkPage() {
  return (
    <>
      <PageHero
        eyebrow="Work"
        title="Work you can inspect, from open-source code to what you keep after an engagement."
        description="Open-source work you can read in the repository, logos from previous client engagements, and the list of what you receive when an engagement ends."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
        secondaryAction={{ label: 'View pricing', href: '/pricing', variant: 'secondary' }}
      />
      <OssProof />
      <Outcomes />
      <Clients />
      <Handover />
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
