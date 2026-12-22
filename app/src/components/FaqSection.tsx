import type { Faq } from '../site/types';

type FaqSectionProps = {
  faqs?: Faq[] | undefined;
  heading?: string;
};

const FaqSection = ({ faqs, heading = 'Frequently asked questions' }: FaqSectionProps) => {
  if (!faqs || faqs.length === 0) return null;

  return (
    <section className="pillar-section">
      <div className="container">
        <div className="pillar-section-header">
          <h2 className="section-title section-title--left">{heading}</h2>
        </div>
        <div className="pillar-faq-grid">
          {faqs.map((faq, index) => (
            <details key={`${index}-${faq.question}`} className="pillar-faq-item" open>
              <summary>{faq.question}</summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FaqSection;
