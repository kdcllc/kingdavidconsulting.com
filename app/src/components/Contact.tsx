import { useMemo } from 'react';

const Contact = () => {
  const formsUrl = useMemo(() => {
    const url = (import.meta as any).env?.VITE_MS_FORMS_EMBED_URL || (import.meta as any).env?.VITE_MS_FORMS_URL || '';
    if (!url) return '';
    // Ensure embed=true is present for proper iframe rendering
    if (url.includes('embed=')) return url;
    const joiner = url.includes('?') ? '&' : '?';
    return `${url}${joiner}embed=true`;
  }, []);

  return (
    <section id="contact" className="contact">
      <div className="container">
        <h2 className="section-title">Get In Touch</h2>
        <p className="contact-intro">Ready to transform your business with AI? Use the form below to reach us.</p>
        {formsUrl ? (
          <div className="forms-embed" style={{ width: '100%', height: '900px', border: 0 }}>
            <iframe
              title="Contact Form"
              src={formsUrl}
              style={{ width: '100%', height: '100%', border: 0 }}
              allowFullScreen
            />
          </div>
        ) : (
          <div className="form-message error">
            Microsoft Forms URL not configured. Please set <code>VITE_MS_FORMS_EMBED_URL</code> in your app environment.
          </div>
        )}
      </div>
    </section>
  );
};

export default Contact;
