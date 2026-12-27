import { OPERATING_RULES_HEADING, operatingRules } from '../content/stack';
import './OperatingRules.css';

const OperatingRules = () => {
  return (
    <section id="how-we-work" className="operating-rules">
      <div className="container">
        <div className="section-header section-header--center">
          <h2 className="section-title">{OPERATING_RULES_HEADING}</h2>
        </div>
        <ul role="list" className="operating-rules-list">
          {operatingRules.map((rule) => (
            <li key={rule.title} className="operating-rule">
              <h3>{rule.title}</h3>
              <p>{rule.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default OperatingRules;
