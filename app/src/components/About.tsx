const trustPoints = [
  'Focused on practical AI strategy, implementation, and modernization work.',
  'Built for teams that want clearer decisions and stronger delivery outcomes.',
  'Uses a direct, client-facing approach instead of heavy technical noise.',
  'Keeps the next step simple, actionable, and easy to discuss.',
];

const About = () => {
  return (
    <section id="about" className="about">
      <div className="container">
        <div className="about-layout">
          <div className="about-copy">
            <span className="section-kicker">About the practice</span>
            <h2 className="section-title section-title--left">Practical enough to guide adoption. Clear enough to move work forward.</h2>
            <p>
              King David Consulting LLC helps organizations make better technical decisions and build solutions that fit the real need.
            </p>
            <p>
              The focus is on business strategy, data readiness, responsible adoption, and the operating model needed to scale.
            </p>
          </div>

          <div className="about-trust-panel">
            <h3>Why clients choose this work</h3>
            <ul className="about-points">
              {trustPoints.map((point) => (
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
