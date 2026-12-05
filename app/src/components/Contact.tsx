import ContactForm from './ContactForm';

interface ContactProps {
  embed?: boolean;
}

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
            : 'Send us a message about your use case and we will reply with a clear next step.'}
        </p>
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
              decoding="async"
            />
          )}
          <h3>What happens next?</h3>
          <ul className="contact-list">
            <li>We read every message and reply with a clear next step.</li>
            <li>Tell us about the decision, the constraints, and your timeline.</li>
          </ul>
        </aside>
      </div>
    </div>
  </section>
);

export default Contact;
