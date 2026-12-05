import ContactForm from './ContactForm';
import { CONTACT_EMAIL } from '../site/contact';

interface ContactProps {
  embed?: boolean;
}

const DirectContact = () => (
  <ul className="contact-list">
    <li>
      Email: <a className="contact-direct-link" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
    </li>
  </ul>
);

const Contact = ({ embed = false }: ContactProps) => (
  <section id="contact" className="contact">
    <div className="container">
      <div className="section-header section-header--center">
        <span className="section-kicker">Contact</span>
        <h2 className="section-title">
          {embed ? 'Send a message to King David Consulting.' : 'Talk through the decision in front of you.'}
        </h2>
        <p className="section-description">
          {embed
            ? 'Tell us about the business problem, the constraints, and the decision in front of you. We read every message and will reply with a clear next step.'
            : 'Send us a message about your use case and we will reply with a clear next step, or reach us directly by email.'}
        </p>
      </div>

      <div className="contact-grid">
        <div className="contact-panel contact-panel--form">
          <ContactForm />
        </div>
        <aside className="contact-panel contact-panel--info">
          <h3>Prefer to reach us directly?</h3>
          <DirectContact />
        </aside>
      </div>
    </div>
  </section>
);

export default Contact;
