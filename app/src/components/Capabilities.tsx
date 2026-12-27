import { Link } from 'react-router-dom';
import {
  CAPABILITIES_HEADING,
  CAPABILITIES_INTRO,
  CAPABILITIES_KICKER,
  CAPABILITIES_ORG_LINK_LABEL,
  CAPABILITIES_REPOS_LABEL,
  EXPERIENCE_LINE,
  GITHUB_ORG_URL,
  capabilities,
} from '../content/capabilities';
import './Capabilities.css';

const ExternalLink = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
    <span className="visually-hidden"> (opens in a new tab)</span>
  </a>
);

const Capabilities = () => (
  <section id="capabilities" className="capabilities" aria-labelledby="capabilities-heading">
    <div className="container">
      <span className="section-kicker">{CAPABILITIES_KICKER}</span>
      <h2 id="capabilities-heading" className="section-title section-title--left">
        {CAPABILITIES_HEADING}
      </h2>
      <p className="capabilities-intro">{EXPERIENCE_LINE}</p>
      <p className="capabilities-intro">{CAPABILITIES_INTRO}</p>
      <div className="capability-grid">
        {capabilities.map((area) => (
          <article key={area.id} className="capability-card" data-capability={area.id}>
            <h3>{area.service}</h3>
            <p>{area.summary}</p>
            <ul className="capability-deliverables">
              {area.deliverables.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
            <p>
              <Link className="capability-link" to={area.href}>
                {area.linkLabel}
              </Link>
            </p>
            {area.repos.length > 0 ? (
              <>
                <p className="capability-repos-label">{CAPABILITIES_REPOS_LABEL}</p>
                <ul role="list" className="capability-repos">
                  {area.repos.map((r) => (
                    <li key={r.name}>
                      <ExternalLink href={r.url}>{r.name}</ExternalLink> — {r.summary}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </article>
        ))}
      </div>
      <p>
        <ExternalLink href={GITHUB_ORG_URL}>{CAPABILITIES_ORG_LINK_LABEL}</ExternalLink>
      </p>
    </div>
  </section>
);

export default Capabilities;
