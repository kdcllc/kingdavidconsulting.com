import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FormEvent } from 'react';
import { contactTopics, type ContactApiResponse } from '../types/contactForm';
import { generateContactChallenge, validateContactSubmission } from '../utils/contactForm';

const defaultInquiry = {
  name: '',
  email: '',
  phone: '',
  company: '',
  topic: contactTopics[0],
  message: '',
};

interface ContactProps {
  redirect?: boolean;
}

const Contact = ({ redirect = true }: ContactProps) => {
  const navigate = useNavigate();
  const [inquiry, setInquiry] = useState(defaultInquiry);
  const [challenge, setChallenge] = useState(() => generateContactChallenge());
  const [antiSpamAnswer, setAntiSpamAnswer] = useState('');
  const [formStatus, setFormStatus] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    setChallenge(generateContactChallenge());
  }, [isSuccess]);

  const challengeText = useMemo(() => challenge.prompt, [challenge]);

  const handleInquirySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormStatus('');

    const validation = validateContactSubmission(
      {
        ...inquiry,
        antiSpamAnswer: Number(antiSpamAnswer),
      },
      challenge.answer,
    );

    if (!validation.valid) {
      setFormStatus(validation.message);
      setIsSuccess(false);
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.payload),
      });

      const data = (await response.json()) as ContactApiResponse;

      if (!response.ok || !data.success) {
        // Surface the per-field reasons the API sent back, not just the summary.
        const details = !data.success && data.details?.length ? data.details.join(' ') : '';
        const contact = !data.success && data.fallback ? ` You can also email ${data.fallback.email}.` : '';
        setFormStatus(`${details || data.message}${contact}`);
        setIsSuccess(false);
        return;
      }

      // The inquiry was saved, but the notification email may not have sent.
      const undelivered = data.delivered === false;
      setFormStatus(
        undelivered && data.fallback
          ? `${data.message} (${data.fallback.email})`
          : data.message,
      );
      setIsSuccess(true);
      setInquiry(defaultInquiry);
      setAntiSpamAnswer('');
      setChallenge(generateContactChallenge());
      
      if (redirect && !undelivered) {
        setTimeout(() => navigate('/contact/thank-you'), 1500);
      }
    } catch {
      setFormStatus('We could not submit your inquiry right now. Please email info@kingdavidconsulting.com.');
      setIsSuccess(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="contact" className="contact">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Contact</span>
          <h2 className="section-title">Start a use-case review with the decision in front of you.</h2>
          <p className="section-description">Share your context in the form below and we&apos;ll review it with the same care we bring to our client work.</p>
        </div>

        <div className="contact-grid">
          <aside className="contact-panel contact-panel--info">
            <h3>What happens next</h3>
            <p>We review the business problem, constraints, and decision in front of you. If the inquiry is valid, it is saved and routed to the team for follow-up.</p>
            <div className="contact-trust-card">
              <h4>Private and secure by design</h4>
              <p>We keep the form focused on real operational needs, validate submissions server-side, and always give you a direct email if delivery is delayed.</p>
            </div>
          </aside>

          <div className="contact-panel contact-panel--form">
            <form className="contact-inquiry-form" onSubmit={handleInquirySubmit} noValidate>
              <div className="contact-form-intro">
                <span className="contact-step-tag">Use-case review</span>
                <h3>Tell us what you are trying to move forward.</h3>
                <p>Complete the essentials and we&apos;ll follow up with the right next step.</p>
              </div>
              <div className="contact-form-grid">
                <label>
                  Your name
                  <input type="text" name="name" autoComplete="name" value={inquiry.name} onChange={(event) => setInquiry({ ...inquiry, name: event.target.value })} required />
                </label>
                <label>
                  Work email
                  <input type="email" name="email" autoComplete="email" spellCheck={false} value={inquiry.email} onChange={(event) => setInquiry({ ...inquiry, email: event.target.value })} required />
                </label>
                <label>
                  Phone
                  <input type="tel" name="phone" autoComplete="tel" value={inquiry.phone} onChange={(event) => setInquiry({ ...inquiry, phone: event.target.value })} required />
                </label>
                <label>
                  Company
                  <input type="text" name="company" autoComplete="organization" value={inquiry.company} onChange={(event) => setInquiry({ ...inquiry, company: event.target.value })} required />
                </label>
                <label>
                  Inquiry topic
                  <select name="topic" value={inquiry.topic} onChange={(event) => setInquiry({ ...inquiry, topic: event.target.value as typeof inquiry.topic })} required>
                    {contactTopics.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
                  </select>
                </label>
              </div>
              <label>
                What are you trying to do?
                <textarea name="message" rows={5} value={inquiry.message} onChange={(event) => setInquiry({ ...inquiry, message: event.target.value })} required />
              </label>
              <label>
                {challengeText}
                <input
                  type="number"
                  inputMode="numeric"
                  value={antiSpamAnswer}
                  onChange={(event) => setAntiSpamAnswer(event.target.value)}
                  aria-label="Spam check answer"
                  required
                />
              </label>
              <button type="submit" className="cta-button" disabled={isSubmitting}>
                {isSubmitting ? 'Sending…' : 'Send my inquiry'}
              </button>
              <p className="contact-privacy">This form is validated server-side, stored for follow-up, and we&apos;ll share a direct email if delivery is unsuccessful.</p>
            </form>
            <p className="contact-form-status" aria-live="polite" data-status={isSuccess ? 'success' : 'error'}>
              {formStatus || (isSuccess ? 'Thanks for your inquiry.' : '')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
