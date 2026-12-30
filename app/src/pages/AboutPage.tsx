import { Link } from 'react-router-dom';
import About from '../components/About';
import DeliveryProcess from '../components/DeliveryProcess';
import OperatingRules from '../components/OperatingRules';
import OssProof from '../components/OssProof';
import MinistriesBand from '../components/MinistriesBand';
import Contact from '../components/Contact';
import PageHero from '../components/PageHero';
import { PageSection } from './PageComponents';

export function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About"
        title="About our practice of senior engineers who hand everything over."
        description="We explain who does the work, how an engagement runs and on what terms, so you know what you are buying before we talk."
        primaryAction={{ label: 'Tell us about your project', href: '/contact' }}
        secondaryAction={{ label: 'See pricing', href: '/pricing', variant: 'secondary' }}
      />
      <About />
      <OperatingRules />
      <DeliveryProcess />
      <OssProof headingLevel={2} />
      <MinistriesBand />
      <PageSection kicker="More" title="Tools and terms you can read">
        <p className="section-description">
          See <Link to="/agent-kit">agent-kit, our agent workflow for engineering teams</Link>, and read the{' '}
          <Link to="/privacy">privacy notice</Link> before you send us anything.
        </p>
      </PageSection>
      <Contact />
    </>
  );
}
