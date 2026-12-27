import { Link } from 'react-router-dom';
import { ossProjects } from '../content/proof';
import './Proof.css';

const ProofStrip = () => (
  <section className="proof-strip" aria-label="Proof at a glance">
    <div className="container">
      <ul role="list" className="proof-strip-list">
        {ossProjects[0] ? (
          <li>
            <a href={ossProjects[0].url} target="_blank" rel="noopener noreferrer">
              Open-source agent skills
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </li>
        ) : null}
        <li>
          <Link to="/work#clients">Client experience</Link>
        </li>
        <li>
          <Link to="/pricing">Published pricing</Link>
        </li>
        <li>
          <Link to="/pricing#terms">You own the code</Link>
        </li>
      </ul>
    </div>
  </section>
);

export default ProofStrip;
