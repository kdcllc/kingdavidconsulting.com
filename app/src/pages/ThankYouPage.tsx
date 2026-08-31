import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';

const ThankYouPage = () => (
  <>
    <PageHero
      eyebrow="Thank you"
      title="Thanks for your inquiry."
      description="We've received your message and will review it with the same care we bring to our client work."
    />
    <section className="thank-you-section">
      <div className="container">
        <div className="thank-you-card">
          <h2>What happens next</h2>
          <p>
            We'll review the business problem, constraints, and decision in front of you. If it's a good fit, a team member will reach out within 1–2 business days.
          </p>
          <div className="thank-you-actions">
            <Link to="/" className="cta-button">
              Back to home
            </Link>
            <Link to="/contact" className="secondary-button">
              Send another inquiry
            </Link>
          </div>
        </div>
      </div>
    </section>
  </>
);

export default ThankYouPage;
