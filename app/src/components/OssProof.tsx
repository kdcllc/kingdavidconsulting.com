import { OPEN_SOURCE_REPOS } from '../content/openSource';
import { ossProjects } from '../content/proof';
import './Proof.css';

type OssProofProps = {
  headingLevel?: 2 | 3;
  /** Also list every open-source repository and the NuGet download total (used on /work). */
  showRepos?: boolean;
};

// Sum of totalDownloads over the 98 packages returned by
// https://azuresearch-usnc.nuget.org/query?q=owner:kdcllc&take=1000&prerelease=true on 2026-12-30:
// 21,283,188, rounded down to the nearest million.
const NUGET_TOTAL_LABEL = 'over 21 million NuGet downloads';
const NUGET_PROFILE_URL = 'https://www.nuget.org/profiles/kdcllc';

const ExternalLink = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
    <span className="visually-hidden"> (opens in a new tab)</span>
  </a>
);

const OssProof = ({ headingLevel = 2, showRepos = false }: OssProofProps) => {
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
            <p>The same building blocks we reuse on client work: agent orchestration, evaluation gates and Azure Terraform skills.</p>
            <p className="oss-proof-install">
              Install: <code>npx skills add kdcllc/skills</code>
            </p>
            <ul role="list" className="oss-proof-highlights">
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
        {showRepos ? (
          <div className="oss-proof-repos">
            <Heading className="oss-proof-title">Open-source repositories</Heading>
            <p>
              Packages published under kdcllc have <ExternalLink href={NUGET_PROFILE_URL}>{NUGET_TOTAL_LABEL}</ExternalLink>.
            </p>
            <ul role="list" className="pillar-list">
              {OPEN_SOURCE_REPOS.map((repo) => (
                <li key={repo.name}>
                  {/* kdcllc/skills is already linked by the card above. */}
                  {ossProjects.some((p) => p.url === repo.url) ? (
                    <strong>{repo.name}</strong>
                  ) : (
                    <ExternalLink href={repo.url}>{repo.name}</ExternalLink>
                  )}{' '}
                  ({repo.language}): {repo.description}
                  {repo.packageUrl ? (
                    <>
                      {' '}
                      <ExternalLink href={repo.packageUrl}>{`${repo.name} package`}</ExternalLink>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
};

export default OssProof;
