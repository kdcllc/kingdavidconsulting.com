import { outcomes, type Outcome } from '../content/proof';
import './Proof.css';

type OutcomesProps = {
  items?: Outcome[];
};

const Outcomes = ({ items = outcomes }: OutcomesProps) => {
  if (items.length === 0) return null;

  return (
    <section id="outcomes" className="outcomes">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Outcomes</span>
          <h2 className="section-title">Client outcomes</h2>
        </div>
        <div className="outcome-grid">
          {items.map((item) => (
            <article key={item.id} className="outcome-card">
              <h3 className="outcome-title">{item.client}</h3>
              <p>
                <strong>Challenge:</strong> {item.challenge}
              </p>
              <p>
                <strong>Work:</strong> {item.work}
              </p>
              <p>
                <strong>Result:</strong> {item.result}
              </p>
              {item.quote ? (
                <figure className="outcome-quote">
                  <blockquote>{item.quote.text}</blockquote>
                  <figcaption>{item.quote.role}</figcaption>
                </figure>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Outcomes;
