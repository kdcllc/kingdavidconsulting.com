import ContactForm from './ContactForm';
import { RESPONSE_PROMISE } from '../content/offers';
import './Home.css';

interface ContactProps {
  embed?: boolean;
}

const nextSteps = [
  'We get back to you within one business day.',
  'A short call to confirm fit and scope.',
  'A written proposal with scope and price for the entry offer.',
];

const Contact = ({ embed = false }: ContactProps) => (
  <section id="contact" className="contact">
    <div className="container">
      <div className="section-header section-header--center">
        <span className="section-kicker">Contact</span>
        <h2 className="section-title">Tell us about your project.</h2>
        <p className="section-description">Describe the problem, your systems and your timeline. {RESPONSE_PROMISE}</p>
      </div>

      <div className="contact-grid">
        <div className="contact-panel contact-panel--form">
          <ContactForm />
        </div>
        <aside className="contact-panel contact-panel--info">
          {embed && (
            <img
              src="/images/contact-accent.webp"
              alt=""
              className="contact-accent"
              width={1200}
              height={900}
              loading="lazy"
              decoding="async"
            />
          )}
          <h3>What happens next</h3>
          <ol className="contact-steps">
            {nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  </section>
);

export default Contact;
