import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import { comparisonColumns, comparisonRows, comparisonSections } from '../content/fde';
import { PageSection, PillarCTA } from './PageComponents';
import './NewPages.css';

export const FdeVsStaffAugmentationPage = () => (
  <>
    <PageHero
      eyebrow="Choosing a delivery model"
      title="Forward-deployed engineer vs staff augmentation"
      description="Staff augmentation adds hands to your plan. A forward-deployed engineer works inside your repos and answers for a result. Here is how both compare with a traditional consulting firm."
      primaryAction={{ label: 'Send us a message', href: '/contact' }}
      secondaryAction={{ label: 'See pricing', href: '/pricing', variant: 'secondary' }}
    />
    <PageSection id="comparison" kicker="Side by side" title="The three models compared">
      {/* Keyboard users need to reach the scrollable region on mid-width screens. */}
      <div className="comparison-scroll" role="region" aria-label="Comparison table" tabIndex={0}>
        {/* Explicit roles keep table semantics when the narrow layout changes `display`. */}
        <table className="comparison-table" role="table">
          <caption className="visually-hidden">
            Forward-deployed engineering compared with staff augmentation and a traditional consulting firm
          </caption>
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">
                Aspect
              </th>
              {comparisonColumns.map((column) => (
                <th key={column} scope="col" role="columnheader">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {comparisonRows.map((row) => (
              <tr key={row.aspect} role="row">
                <th scope="row" role="rowheader">
                  {row.aspect}
                </th>
                {row.values.map((value, index) => (
                  <td key={comparisonColumns[index]} role="cell" data-label={comparisonColumns[index]}>
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageSection>
    {comparisonSections.map((section) => (
      <PageSection key={section.id} id={section.id} kicker="In practice" title={section.title} className="new-page-prose">
        {section.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </PageSection>
    ))}
    <PageSection id="next" kicker="Read next" title="Go deeper" className="new-page-prose">
      <p>
        Start with <Link to="/forward-deployed-engineer">what a forward-deployed engineer is</Link>, check the starting prices on the{' '}
        <Link to="/pricing">pricing page</Link> or pick a topic from our <Link to="/services">services</Link>.
      </p>
    </PageSection>
    <PillarCTA
      title="Not sure which model fits?"
      description="Tell us about the work and who would own it afterwards. If contractors or a product would serve you better, we will say so."
      primaryAction={{ label: 'Send us a message', href: '/contact' }}
      secondaryAction={{ label: 'See pricing', href: '/pricing' }}
    />
  </>
);
