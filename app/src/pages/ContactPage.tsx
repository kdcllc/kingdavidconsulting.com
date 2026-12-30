import Contact from '../components/Contact';
import FaqSection from '../components/FaqSection';
import PageHero from '../components/PageHero';
import { faqsByPath } from '../content/faqs';
import { RESPONSE_PROMISE } from '../content/offers';

const ContactPage = () => (
  <>
    <PageHero
      eyebrow="Contact"
      title="Contact us about what you need built."
      description={`Describe what you need built, fixed or reviewed, and we will tell you the smallest useful next step. ${RESPONSE_PROMISE}`}
    />
    <Contact embed />
    <FaqSection faqs={faqsByPath['/contact']} />
  </>
);

export default ContactPage;
