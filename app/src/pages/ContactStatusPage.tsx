import { Link } from 'react-router-dom';
import { STATUS } from '../site/contactContract';
import { CONTACT_EMAIL } from '../site/contact';

interface ContactStatusPageProps {
  variant: 'sent' | 'error';
}

const ContactStatusPage = ({ variant }: ContactStatusPageProps) => {
  const status = STATUS[variant];
  return (
    <section className="page-hero">
      <div className="container">
        <h1>{status.title}</h1>
        <p>{status.body}</p>
        {variant === 'error' && (
          <p>
            You can also email us at{' '}
            <a className="contact-direct-link" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </p>
        )}
        <div className="cta-band-actions">
          <Link to="/" className="cta-button">Back to home</Link>
          <Link to="/contact" className="secondary-button">Back to the contact form</Link>
        </div>
      </div>
    </section>
  );
};

export default ContactStatusPage;
