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

const Contact = () => {
  return (
    <section id="contact" className="contact">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Email info@kingdavidconsulting.com</span>
          <h2 className="section-title">Choose the email that matches the work you want to start.</h2>
          <p className="section-description">Each option opens a prefilled message so the first response starts with context.</p>
        </div>

        <div className="contact-grid">
          <aside className="contact-panel contact-panel--info">
            <h3>What each email is for</h3>
            <div className="contact-step-grid">
              {journeyPrompts.map((prompt, index) => (
                <div key={prompt.step} className="contact-step-card">
                  <span className="contact-step-tag">{prompt.step}</span>
                  <h4>{prompt.title}</h4>
                  <p>{prompt.description}</p>
                  <a className="secondary-button contact-direct-link" href={emailActions[index].href}>
                    Email about {prompt.title.toLowerCase()}
                  </a>
                </div>
              ))}
            </div>

            <div className="contact-trust-card">
              <h4>What happens next</h4>
              <p>After you send the email, reply with any missing details and we&apos;ll confirm the next step directly by email.</p>
            </div>
          </aside>

          <div className="contact-panel contact-panel--form">
            <div className="contact-fallback">
              <h3>Pick the closest match</h3>
              <p>
                These emails are ready to send to info@kingdavidconsulting.com with the right subject line and message prompt already filled in.
              </p>
              <div className="contact-step-grid">
                {emailActions.map((action) => (
                  <div key={action.title} className="contact-step-card">
                    <span className="contact-step-tag">Email</span>
                    <h4>{action.title}</h4>
                    <p>{action.description}</p>
                    <a className="cta-button" href={action.href}>
                      Open email draft
                    </a>
                  </div>
                ))}
              </div>
            </div>
            <p className="contact-privacy">Email is the primary intake path now. There is no form to fill out on this page.</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
