const trustPoints = [
  'Founded in 2014 and built as a small business focused on practical technical help.',
  'The current site and deployment stack already run in the Microsoft ecosystem with Azure Static Web Apps, Microsoft Forms, and Clarity.',
  'Public work in GitHub shows hands-on patterns across .NET, Microsoft Fabric, MCP, and AI tooling.',
  'The delivery style favors readable architecture, reusable foundations, and a clear next step over bloated scope.',
];

const About = () => {
  return (
    <section id="about" className="about">
      <div className="container">
        <div className="about-layout">
          <div className="about-copy">
            <span className="section-kicker">About the practice</span>
            <h2 className="section-title section-title--left">Small enough to stay practical. Technical enough to ship serious work.</h2>
            <p>
              King David Consulting LLC started in the summer of 2014 as a small business created by a committed couple. The through-line is still the same: help organizations make better technical decisions and build solutions that fit the real need.
            </p>
            <p>
              Today the focus is sharper around agentic AI, Azure migration and modernization, and Microsoft-aligned implementation. The goal is not to overwhelm buyers with every possible capability—it is to help them see a believable path from current state to working delivery.
            </p>
          </div>

          <div className="about-trust-panel">
            <h3>What supports the story</h3>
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
