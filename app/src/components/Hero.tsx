const Hero = () => {
  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      const offsetTop = element.offsetTop - 70;
      window.scrollTo({
        top: offsetTop,
        behavior: 'smooth'
      });
    }
  };

  return (
    <section id="home" className="hero">
      <div className="container">
        <div className="hero-content">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem' }}>
            <div style={{
              background: 'rgba(255, 255, 255, 0.95)',
              borderRadius: '16px',
              padding: '20px 40px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
              backdropFilter: 'blur(10px)'
            }}>
              <img src="/images/logos/site-logo-large.png" alt="King David Consulting LLC" style={{ height: '80px', width: 'auto', display: 'block' }} />
            </div>
          </div>
          <h2 className="hero-title">Build Enterprise Agentic AI Applications</h2>
          <p className="hero-subtitle">Expert consulting in autonomous AI agents, multi-agent systems, and enterprise-grade AI solutions that drive real business value</p>
          <button 
            className="cta-button" 
            onClick={() => scrollToSection('contact')}
          >
            Get Started
          </button>
        </div>
      </div>
    </section>
  );
};

export default Hero;
