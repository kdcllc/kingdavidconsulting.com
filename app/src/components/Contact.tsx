import { useState } from 'react';
import type { FormEvent } from 'react';
import { buildContactEmailLink } from '../utils/contactEmail';

const journeyPrompts = [
  {
    step: 'Theme 1',
    title: 'Business strategy',
    description: 'Share the business outcome, audience, and decision you want the roadmap to support.',
  },
  {
    step: 'Theme 2',
    title: 'Data strategy',
    description: 'Share the data sources, governance concerns, and integration boundaries that shape the work.',
  },
  {
    step: 'Theme 3',
    title: 'Adoption and skilling',
    description: 'Share who will use it, what trust signals are required, and what training would make rollout realistic.',
  },
];

const emailActions = [
  {
    title: 'Business strategy',
    description: 'Use this when the business outcome, decision, and success measure need to be clarified first.',
    href: buildContactEmailLink(
      'Business strategy inquiry',
      [
        'Hi King David Consulting,',
        '',
        'I would like to discuss business strategy for AI adoption.',
        '',
        'Business outcome:',
        'Current challenge:',
        'Decision needed:',
        'Timeline:',
        '',
        'Thanks,',
        '[Your name]',
      ].join('\n'),
    ),
  },
  {
    title: 'Data strategy',
    description: 'Use this when data access, governance, or integration boundaries are the main constraint.',
    href: buildContactEmailLink(
      'Data strategy inquiry',
      [
        'Hi King David Consulting,',
        '',
        'I would like to discuss data readiness and governance.',
        '',
        'Data sources involved:',
        'Governance or access concerns:',
        'Integration boundaries:',
        'Timeline:',
        '',
        'Thanks,',
        '[Your name]',
      ].join('\n'),
    ),
  },
  {
    title: 'Adoption and skilling',
    description: 'Use this when rollout, trust, or role-based skilling needs to be planned.',
    href: buildContactEmailLink(
      'Adoption and skilling inquiry',
      [
        'Hi King David Consulting,',
        '',
        'I would like to discuss adoption, rollout, and skilling.',
        '',
        'Who will use it:',
        'Trust or guardrail concerns:',
        'Training needed:',
        'Timeline:',
        '',
        'Thanks,',
        '[Your name]',
      ].join('\n'),
    ),
  },
  {
    title: 'General inquiry',
    description: 'Use this when you want to start with the broadest possible project summary.',
    href: buildContactEmailLink(
      'General inquiry',
      [
        'Hi King David Consulting,',
        '',
        'I would like to discuss an AI strategy or modernization project.',
        '',
        'Best fit area:',
        'Business outcome:',
        'Current constraints:',
        'Timeline:',
        '',
        'Thanks,',
        '[Your name]',
      ].join('\n'),
    ),
  },
];

const interests = [
  'Azure AI and agents',
  'Data readiness and governance',
  'Responsible AI and adoption',
  'Azure migration and modernization',
  '.NET modernization',
  'Azure cost optimization',
  'Microsoft Copilot',
  'Technology for ministries and nonprofits',
  'Not sure yet',
];

const getEmailDraftText = (href: string) => {
  const [, query = ''] = href.split('?');
  const parameters = new URLSearchParams(query);
  const subject = parameters.get('subject') ?? '';
  const body = parameters.get('body') ?? '';

  return `To: info@kingdavidconsulting.com\nSubject: ${subject}\n\n${body}`;
};

const Contact = () => {
  const [inquiry, setInquiry] = useState({
    name: '',
    email: '',
    company: '',
    interest: interests[0],
    goal: '',
  });
  const [draftStatus, setDraftStatus] = useState('');

  const copyEmailDraft = async (href: string) => {
    try {
      await navigator.clipboard.writeText(getEmailDraftText(href));
      setDraftStatus('Your email draft was copied. Paste it into an email if your email client did not open.');
    } catch {
      setDraftStatus('Your email client should open with a prepared draft. If it does not, configure an email app for mailto links.');
    }
  };

  const handleInquirySubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const draftLink = buildContactEmailLink('Use-case review inquiry', [
      'Hi King David Consulting,',
      '',
      'I would like to start a use-case review.',
      '',
      `Name: ${inquiry.name}`,
      `Work email: ${inquiry.email}`,
      `Company: ${inquiry.company}`,
      `Primary interest: ${inquiry.interest}`,
      `What I am trying to do: ${inquiry.goal}`,
      '',
      'Thanks,',
      inquiry.name,
    ].join('\n'));
    void copyEmailDraft(draftLink);
  };

  return (
    <section id="contact" className="contact">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Email info@kingdavidconsulting.com</span>
          <h2 className="section-title">Start a use-case review with the context that matters.</h2>
          <p className="section-description">Use the inquiry form or choose a focused email draft so the conversation begins with your goal and constraints.</p>
        </div>

        <div className="contact-grid">
          <aside className="contact-panel contact-panel--info">
            <h3>What happens next</h3>
            <p>Start with the business outcome or delivery decision in front of you. The site prepares an email draft that you review and send from your own email client.</p>
            <div className="contact-step-grid">
              {journeyPrompts.map((prompt, index) => (
                <div key={prompt.step} className="contact-step-card">
                  <span className="contact-step-tag">{prompt.step}</span>
                  <h4>{prompt.title}</h4>
                  <p>{prompt.description}</p>
                  <button type="button" className="secondary-button contact-direct-link" onClick={() => void copyEmailDraft(emailActions[index].href)}>
                    Copy {prompt.title.toLowerCase()} email
                  </button>
                </div>
              ))}
            </div>

            <div className="contact-trust-card">
              <h4>Your details stay in your control</h4>
              <p>This site does not submit or store your inquiry. It only creates the email draft you choose to send.</p>
            </div>
          </aside>

          <div className="contact-panel contact-panel--form">
            <form className="contact-inquiry-form" onSubmit={handleInquirySubmit}>
              <div className="contact-form-intro">
                <span className="contact-step-tag">Use-case review</span>
                <h3>Tell us what you are trying to move forward.</h3>
                <p>Complete the essentials and we&apos;ll open a prepared email draft with your context included.</p>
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
                  Company
                  <input type="text" name="company" autoComplete="organization" value={inquiry.company} onChange={(event) => setInquiry({ ...inquiry, company: event.target.value })} required />
                </label>
                <label>
                  Primary interest
                  <select name="interest" value={inquiry.interest} onChange={(event) => setInquiry({ ...inquiry, interest: event.target.value })}>
                    {interests.map((interest) => <option key={interest}>{interest}</option>)}
                  </select>
                </label>
              </div>
              <label>
                What are you trying to do?
                <textarea name="goal" rows={5} value={inquiry.goal} onChange={(event) => setInquiry({ ...inquiry, goal: event.target.value })} required />
              </label>
              <button type="submit" className="cta-button">Copy my email draft</button>
              <p className="contact-privacy">Your details are not transmitted or stored by this website. Submitting copies an email draft for you to review and paste into your email client.</p>
            </form>
            <p className="contact-form-status" aria-live="polite">{draftStatus}</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
