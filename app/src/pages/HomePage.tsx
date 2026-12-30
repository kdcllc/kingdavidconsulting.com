import Hero from '../components/Hero';
import ProofStrip from '../components/ProofStrip';
import Services from '../components/Services';
import StackSection from '../components/StackSection';
import DeliveryProcess from '../components/DeliveryProcess';
import Offers from '../components/Offers';
import OssProof from '../components/OssProof';
import { Link } from 'react-router-dom';
import MinistriesBand from '../components/MinistriesBand';
import About from '../components/About';
import CtaSection from '../components/CtaSection';
import Contact from '../components/Contact';
import FaqSection from '../components/FaqSection';
import { faqsByPath } from '../content/faqs';
import { RESPONSE_PROMISE } from '../content/offers';
import '../components/Home.css';

export function HomePage() {
  return (
    <>
      <Hero />
      <ProofStrip />
      <Services />
      <StackSection />
      <DeliveryProcess />
      <section id="offers" className="home-offers-section">
        <div className="container">
          <div className="section-header section-header--center">
            <span className="section-kicker">Pricing</span>
            <h2 className="section-title">What it costs to start</h2>
            <p className="section-description">Every offer has a published starting price, a duration and named deliverables.</p>
          </div>
          <Offers variant="summary" headingLevel={3} />
          <p>
            New to the model? Read <Link to="/forward-deployed-engineer">what a forward-deployed engineer does</Link>.
          </p>
        </div>
      </section>
      <OssProof headingLevel={2} />
      <MinistriesBand />
      <About linkToAbout />
      <FaqSection faqs={faqsByPath['/']} />
      <CtaSection
        title="What is the smallest next step?"
        description={`Tell us about your project and we will propose one small, priced first step. ${RESPONSE_PROMISE}`}
        primaryAction={{ label: 'Tell us about your project', href: '/contact' }}
        secondaryAction={{ label: 'See pricing', href: '/pricing', variant: 'secondary' }}
      />
      <Contact />
    </>
  );
}
