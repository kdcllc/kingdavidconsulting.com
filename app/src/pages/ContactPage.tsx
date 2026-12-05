import Contact from '../components/Contact';
import FaqSection from '../components/FaqSection';
import PageHero from '../components/PageHero';
import { faqsByPath } from '../content/faqs';

const ContactPage = () => (
  <>
    <PageHero
      eyebrow="Contact"
      title="Start a use-case review with the decision in front of you."
      description="Tell us about the decision in front of you, and we'll reply with the right next step."
    />
    <Contact embed />
    <FaqSection faqs={faqsByPath['/contact']} />
  </>
);

export default ContactPage;
