import About from '../components/About';
import DeliveryProcess from '../components/DeliveryProcess';
import OperatingRules from '../components/OperatingRules';
import OssProof from '../components/OssProof';
import MinistriesBand from '../components/MinistriesBand';
import Contact from '../components/Contact';
import PageHero from '../components/PageHero';

export function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About"
        title="A small practice of senior engineers who build in your systems and hand everything over."
        description="We explain who does the work, how an engagement runs and on what terms, so you know what you are buying before we talk."
        primaryAction={{ label: 'Tell us about your project', href: '/contact' }}
        secondaryAction={{ label: 'See pricing', href: '/pricing', variant: 'secondary' }}
      />
      <About />
      <OperatingRules />
      <DeliveryProcess />
      <OssProof headingLevel={2} />
      <MinistriesBand />
      <Contact />
    </>
  );
}
