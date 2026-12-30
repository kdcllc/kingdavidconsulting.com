import { Link } from 'react-router-dom';
import Services from '../components/Services';
import StackSection from '../components/StackSection';
import Contact from '../components/Contact';
import PageHero from '../components/PageHero';
import FaqSection from '../components/FaqSection';
import { OfferCallout } from './PageComponents';
import { faqsByPath } from '../content/faqs';
import '../components/Home.css';

export function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="Forward-deployed engineering services"
        title="Forward-deployed engineering services for Azure, AI and .NET teams."
        description="Services for businesses and ministries on Azure and Microsoft, in the language you run. Choose the problem closest to yours. Each service has a priced entry offer, and our engineers work inside your repos and tenant to deliver it. Ministries and nonprofits can also start from our ministries page."
        primaryAction={{ label: 'Tell us about your project', href: '/contact' }}
        secondaryAction={{ label: 'See pricing', href: '/pricing', variant: 'secondary' }}
      />
      <Services />
      <StackSection />
      <section id="not-sure" className="services-not-sure">
        <div className="container">
          <h2 className="section-title section-title--left">Not sure where to start?</h2>
          <p>Start with a Diagnostic Sprint. We look at your current estate and end with a scoped and priced next step.</p>
          <OfferCallout offerId="diagnostic-sprint" />
          <p>
            <Link to="/ai-strategy-roadmap">Read our AI strategy roadmap</Link>
          </p>
          <p>
            New to the model? Read <Link to="/forward-deployed-engineer">what a forward-deployed engineer does</Link> and see{' '}
            <Link to="/fde-vs-staff-augmentation">how it compares with staff augmentation and consulting</Link>. Consultancies can read
            about <Link to="/for-microsoft-partners">delivery capacity for Microsoft partners</Link>.
          </p>
        </div>
      </section>
      <FaqSection faqs={faqsByPath['/services']} />
      <Contact />
    </>
  );
}
