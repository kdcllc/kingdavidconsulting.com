import { AI_STACK_LINE, PLATFORM_LABEL, STACK_HEADING, STACK_INTRO, languages } from '../content/stack';
import './Stack.css';

type StackSectionProps = {
  headingLevel?: 2 | 3;
};

const StackSection = ({ headingLevel = 2 }: StackSectionProps) => {
  const Heading = `h${headingLevel}` as 'h2' | 'h3';
  const ItemHeading = `h${headingLevel + 1}` as 'h3' | 'h4';

  return (
    <section id="stack" className="stack-section">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">{PLATFORM_LABEL}</span>
          <Heading className="section-title">{STACK_HEADING}</Heading>
          <p className="section-description">{STACK_INTRO}</p>
        </div>
        <ul role="list" className="stack-grid">
          {languages.map((language) => (
            <li key={language.name} className="stack-card">
              <ItemHeading className="stack-card-title">{language.name}</ItemHeading>
              <p>{language.usedFor}</p>
            </li>
          ))}
        </ul>
        <p className="stack-ai-line">{AI_STACK_LINE}</p>
      </div>
    </section>
  );
};

export default StackSection;
