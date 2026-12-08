import { ossProjects } from '../content/proof';
import './Proof.css';

type OssProofProps = {
  headingLevel?: 2 | 3;
};

const OssProof = ({ headingLevel = 2 }: OssProofProps) => {
  const Heading = `h${headingLevel}` as 'h2' | 'h3';

  return (
    <section id="open-source" className="oss-proof">
      <div className="container">
        {ossProjects.map((project) => (
          <article key={project.name} className="oss-proof-card">
            <div>
              <span className="section-kicker">Reusable IP, in the open</span>
              <Heading className="oss-proof-title">{project.name}</Heading>
              <p className="oss-proof-meta">License: {project.license}</p>
            </div>
            <p>{project.summary}</p>
            <p>
              The same building blocks we reuse on client work: agent orchestration, evaluation gates and Azure Terraform skills.
            </p>
            <p className="oss-proof-install">
              Install: <code>npx skills add kdcllc/skills</code>
            </p>
            <ul className="oss-proof-highlights">
              {project.highlights.map((h) => (
                <li key={h.name}>
                  <strong>{h.name}</strong> — {h.proves}
                </li>
              ))}
            </ul>
            <p>
              <a href={project.url} target="_blank" rel="noopener noreferrer">
                View {project.name} on GitHub
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </p>
          </article>
        ))}
      </div>
    </section>
  );
};

export default OssProof;
