import { Link } from 'react-router-dom';
import { EXPERIENCE_LINE } from '../content/capabilities';
import { CAPACITY_LINE } from '../content/offers';
import { LANGUAGES_LABEL, PLATFORM_LABEL } from '../content/stack';
import './Home.css';

const points = [
  `Senior engineers who build on ${PLATFORM_LABEL} in ${LANGUAGES_LABEL}.`,
  EXPERIENCE_LINE,
  CAPACITY_LINE,
  'Vendor-neutral: we recommend what fits, not what pays us.',
  'We work from your systems: your repos, your standups, your tenant.',
];

type AboutProps = {
  linkToAbout?: boolean;
};

const About = ({ linkToAbout = false }: AboutProps) => {
  return (
    <section id="about" className="about">
      <div className="container">
        <div className="about-layout">
          <div className="about-copy">
            <span className="section-kicker">About the practice</span>
            <h2 className="section-title section-title--left">Who does the work</h2>
            <p>
              King David Consulting LLC is a small practice of senior engineers. We build and ship in your environment rather than advising
              from the outside.
            </p>
            <div className="about-links">
              {linkToAbout ? <Link to="/about">How we work and on what terms</Link> : null}
              <Link to="/work">See our work and proof</Link>
            </div>
          </div>

          <div className="about-trust-panel">
            <h3>What to expect</h3>
            <ul role="list" className="about-points">
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
