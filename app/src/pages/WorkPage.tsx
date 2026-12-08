import Capabilities from '../components/Capabilities';
import Clients from '../components/Clients';
import Contact from '../components/Contact';
import FaqSection from '../components/FaqSection';
import Handover from '../components/Handover';
import MinistriesServed from '../components/MinistriesServed';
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
        description="What our embedded engineers deliver, open-source code you can read on GitHub, the ministries we have served, and what you keep after an engagement."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
        secondaryAction={{ label: 'View pricing', href: '/pricing', variant: 'secondary' }}
      />
      <Capabilities />
      <MinistriesServed />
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
