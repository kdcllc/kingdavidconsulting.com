import Contact from '../components/Contact';
import PageHero from '../components/PageHero';

const ContactPage = () => (
  <>
    <PageHero
      eyebrow="Contact"
      title="Start a use-case review with the decision in front of you."
      description="Share the outcome you want to move, and we'll follow up with the right next step."
    />
    <Contact />
  </>
);

export default ContactPage;
