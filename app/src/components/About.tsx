const About = () => {
  const stats = [
    { number: '50+', label: 'Projects Completed' },
    { number: '100%', label: 'Client Satisfaction' },
    { number: '10+', label: 'Years Experience' }
  ];

  return (
    <section id="about" className="about">
      <div className="container">
        <h2 className="section-title">About Us</h2>
        <div className="about-content">
          <p>
            King David Consulting LLC was started as a small-business by a committed couple in the summer of 2014. It is a relatively young company but able to bring value and direction to many non-profit and for profit organizations by giving them technical advice and providing them with technical solutions that best fit their needs.
          </p>
          <p>
            King David Consulting LLC specializes in building enterprise-grade Agentic AI applications that transform how businesses operate. We architect autonomous AI systems using cutting-edge frameworks like LangGraph, AutoGen, Semantic Kernel, and Azure AI services to create intelligent agents that reason, plan, and execute complex tasks.
          </p>
          <p>
            Our expertise spans the full stack of modern AI development: from multi-agent orchestration and RAG pipelines to production deployment on Azure with comprehensive observability, security, and governance. We help enterprises move from AI experimentation to production-ready solutions that deliver measurable business impact.
          </p>
        </div>
        <div className="stats">
          {stats.map((stat, index) => (
            <div key={index} className="stat">
              <h3>{stat.number}</h3>
              <p>{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default About;
