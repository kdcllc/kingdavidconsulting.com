import BookingCta from './BookingCta';
import { BOOKINGS_EMBEDDABLE, BOOKINGS_URL, CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_TEL } from '../site/contact';

interface ContactProps {
  embed?: boolean;
}

const DirectContact = () => (
  <ul className="contact-list">
    <li>
      Email: <a className="contact-direct-link" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
    </li>
    <li>
      Phone: <a className="contact-direct-link" href={`tel:${CONTACT_PHONE_TEL}`}>{CONTACT_PHONE}</a>
    </li>
  </ul>
);

const Contact = ({ embed = false }: ContactProps) => {
  if (!embed) {
    return (
      <section id="contact" className="contact">
        <div className="container">
          <div className="section-header section-header--center">
            <span className="section-kicker">Contact</span>
            <h2 className="section-title">Talk through the decision in front of you.</h2>
            <p className="section-description">
              Book a call to review your use case, or reach us directly by email or phone.
            </p>
          </div>
          <div className="contact-panel contact-panel--info">
            <BookingCta />
            <DirectContact />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="contact" className="contact">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Contact</span>
          <h2 className="section-title">Book a call with King David Consulting.</h2>
          <p className="section-description">
            Pick a time that works for you and we will review the business problem, constraints, and decision in front of you.
          </p>
        </div>

        <div className="contact-grid">
          {BOOKINGS_URL !== null && !BOOKINGS_EMBEDDABLE && (
            <div className="contact-panel contact-panel--booking">
              <h3>Book a call</h3>
              <p>
                Our booking page opens in a new tab. Pick a meeting time, then sign in or continue as a guest.
              </p>
              <p>
                <BookingCta label="Open booking page" />
              </p>
            </div>
          )}
          {BOOKINGS_URL !== null && BOOKINGS_EMBEDDABLE && (
            <div className="contact-panel contact-panel--booking">
              <iframe
                src={BOOKINGS_URL}
                title="Book a call with King David Consulting"
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                style={{ width: '100%', height: 'clamp(640px, 80vh, 900px)', border: 0 }}
              />
              <p>
                <BookingCta label="Open booking page in a new tab" variant="secondary" />
              </p>
            </div>
          )}
          <aside className="contact-panel contact-panel--info">
            <h3>{BOOKINGS_URL !== null ? 'Prefer to reach us directly?' : 'Get in touch'}</h3>
            <DirectContact />
          </aside>
        </div>
      </div>
    </section>
  );
};

export default Contact;
