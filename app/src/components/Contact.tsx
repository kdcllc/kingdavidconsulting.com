import { useMemo } from 'react';

interface ContactEnv {
  VITE_MS_FORMS_EMBED_URL?: string;
  VITE_MS_FORMS_URL?: string;
}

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
          <h2 className="section-title">Bring the business problem, the current stack, and the pressure points.</h2>
          <p className="section-description">
            This intake is designed for practical first conversations around agentic AI work, Azure migration and modernization, or the delivery architecture needed to support both.
          </p>
        </div>

        <div className="contact-grid">
          <aside className="contact-panel contact-panel--info">
            <h3>What to include</h3>
            <ul className="contact-list">
              <li>The workflow, application, or operational problem you need to improve.</li>
              <li>Where Azure migration, modernization, or AI fits into the decision.</li>
              <li>The systems, data sources, or Microsoft tooling already in play.</li>
            </ul>

            <div className="contact-trust-card">
              <h4>Why this form is here</h4>
              <p>
                The site already uses Microsoft Forms for intake, which keeps the contact flow aligned with the Microsoft ecosystem highlighted across the rest of the experience.
              </p>
            </div>

            {directFormsUrl && (
              <a href={directFormsUrl} className="secondary-button contact-direct-link" target="_blank" rel="noopener noreferrer">
                Open the form in a new tab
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
            <p className="contact-privacy">
              Your details are used only to respond to this inquiry. We do not sell or share contact information.
            </p>
            {directFormsUrl && (
              <p className="contact-privacy">
                If the embed does not load, use the direct form link above to complete the intake in a separate tab.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
