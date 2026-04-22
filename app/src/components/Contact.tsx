import { useMemo } from 'react';

interface ContactEnv {
  VITE_MS_FORMS_EMBED_URL?: string;
  VITE_MS_FORMS_URL?: string;
}

const journeyPrompts = [
  {
    step: 'Step 1',
    title: 'Assess AI maturity',
    description: 'Share the workflow, systems, and blockers you need help diagnosing.',
  },
  {
    step: 'Step 2',
    title: 'Identify and prioritize use cases',
    description: 'Share the shortlist you are considering and where prioritization is stuck.',
  },
  {
    step: 'Step 3',
    title: 'Test in sandbox or pilot',
    description: 'Share the pilot idea, target users, and what the proof needs to validate.',
  },
];

const Contact = () => {
  const contactEnv = import.meta.env as ImportMetaEnv & ContactEnv;

  const rawFormsUrl = useMemo(
    () => contactEnv.VITE_MS_FORMS_EMBED_URL || contactEnv.VITE_MS_FORMS_URL || '',
    [contactEnv.VITE_MS_FORMS_EMBED_URL, contactEnv.VITE_MS_FORMS_URL],
  );

  const formsUrl = useMemo(() => {
    if (!rawFormsUrl) {
      return '';
    }

    if (rawFormsUrl.includes('embed=')) {
      return rawFormsUrl;
    }

    const joiner = rawFormsUrl.includes('?') ? '&' : '?';
    return `${rawFormsUrl}${joiner}embed=true`;
  }, [rawFormsUrl]);

  const directFormsUrl = useMemo(() => {
    if (!rawFormsUrl) {
      return '';
    }

    const cleaned = rawFormsUrl.replace(/([?&])embed=true(&?)/, (_match, prefix, suffix) => (suffix ? prefix : ''));
    return cleaned.replace(/[?&]$/, '');
  }, [rawFormsUrl]);

  return (
    <section id="contact" className="contact">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Start the conversation</span>
          <h2 className="section-title">Use the 3-step readiness framework to give the first call useful context.</h2>
          <p className="section-description">
            The intake form collects your contact details and a short help message. Use that note to tell us whether you need maturity assessment, use-case prioritization, or a sandbox or pilot.
          </p>
        </div>

        <div className="contact-grid">
          <aside className="contact-panel contact-panel--info">
            <h3>Use the framework to frame your note</h3>
            <div className="contact-step-grid">
              {journeyPrompts.map((prompt) => (
                <div key={prompt.step} className="contact-step-card">
                  <span className="contact-step-tag">{prompt.step}</span>
                  <h4>{prompt.title}</h4>
                  <p>{prompt.description}</p>
                </div>
              ))}
            </div>

            <div className="contact-prompt-card">
              <h4>How to fill it out</h4>
              <p>
                The form asks for your name, email, company, and a short message. In that message, tell us which step feels closest and what decision you need to make next.
              </p>
            </div>

            <h3>What to include</h3>
            <ul className="contact-list">
              <li>The workflow, application, or operational problem you need to improve.</li>
              <li>Which of the three readiness steps best matches the work and what decision comes next.</li>
              <li>The systems, data sources, or Microsoft tooling already in play.</li>
            </ul>

            <div className="contact-trust-card">
              <h4>What we do next</h4>
              <p>
                After intake, we&apos;ll schedule a brief readiness call to clarify blockers, timeline, and whether the immediate need is diagnostic, prioritization, or proof.
              </p>
            </div>

            {directFormsUrl && (
              <a href={directFormsUrl} className="secondary-button contact-direct-link" target="_blank" rel="noopener noreferrer">
                Open the intake form in a new tab
              </a>
            )}
          </aside>

          <div className="contact-panel contact-panel--form">
            {formsUrl ? (
              <div className="forms-shell">
                <iframe
                  title="Contact Form"
                  src={formsUrl}
                  className="forms-embed"
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            ) : (
              <div className="contact-fallback">
                <h3>Contact form not configured</h3>
                <p>
                  Set <code>VITE_MS_FORMS_EMBED_URL</code> in the app environment to enable the Microsoft Forms intake experience.
                </p>
              </div>
            )}
            <p className="contact-privacy">Your details are used only to respond to this inquiry. We do not sell or share contact information.</p>
            {directFormsUrl && (
              <p className="contact-privacy">
                If the embed does not load, use the direct form link above and mention the readiness step that fits best in your message.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
