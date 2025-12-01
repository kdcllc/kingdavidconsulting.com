interface ServiceCard {
  icon: string;
  title: string;
  description: string;
}

const Services = () => {
  const services: ServiceCard[] = [
    {
      icon: '🤖',
      title: 'Agentic AI Development',
      description: 'Build autonomous AI agents with advanced reasoning, tool use, and decision-making capabilities using LangGraph, AutoGen, and Semantic Kernel.'
    },
    {
      icon: '🔄',
      title: 'Multi-Agent Systems',
      description: 'Design and implement collaborative multi-agent architectures for complex enterprise workflows, task delegation, and intelligent automation.'
    },
    {
      icon: '🏢',
      title: 'Enterprise AI Applications',
      description: 'Production-ready AI solutions with Azure AI, OpenAI, observability, security, and compliance built-in from day one.'
    },
    {
      icon: '☁️',
      title: 'Azure AI & Cloud',
      description: 'Scalable AI infrastructure on Azure with AI Search, Document Intelligence, GPT-4, and enterprise-grade deployment patterns.'
    },
    {
      icon: '📊',
      title: 'RAG & Knowledge Systems',
      description: 'Retrieval-Augmented Generation pipelines with vector databases, semantic search, and intelligent document processing.'
    },
    {
      icon: '🔒',
      title: 'AI Governance & Security',
      description: 'Responsible AI frameworks, content filtering, prompt injection protection, and compliance for regulated industries.'
    }
  ];

  return (
    <section id="services" className="services">
      <div className="container">
        <h2 className="section-title">Our Services</h2>
        <div className="services-grid">
          {services.map((service, index) => (
            <div key={index} className="service-card">
              <div className="service-icon">{service.icon}</div>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Services;
