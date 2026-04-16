import { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import './App.css';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Services from './components/Services';
import CaseStudies from './components/CaseStudies';
import Projects from './components/Projects';
import Clients from './components/Clients';
import About from './components/About';
import Contact from './components/Contact';
import Footer from './components/Footer';

function App() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    // Add JSON-LD structured data for SEO
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'King David Consulting LLC',
      url: 'https://kingdavidconsulting.com',
      logo: 'https://kingdavidconsulting.com/images/logos/site-logo-small.png',
      description: 'Expert AI & Software Consulting Services. Transform your business with cutting-edge AI solutions, cloud architecture, and custom software development.',
      sameAs: [
        'https://tech.kingdavidconsulting.com',
        'https://github.com/kdcllc'
      ],
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'US'
      },
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'Customer Service',
        url: 'https://kingdavidconsulting.com/contact'
      },
      knowsAbout: [
        'AI Agents',
        'Agentic AI',
        'Artificial Intelligence',
        'Machine Learning',
        'Cloud Computing',
        'Azure',
        'Software Development',
        'Business Transformation'
      ]
    };

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);

    return () => {
      document.head.removeChild(script);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 100);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="App">
      <Navbar scrolled={scrolled} />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/case-studies" element={<CaseStudiesPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/clients" element={<ClientsPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
      </Routes>
      <Footer />
    </div>
  );
}

function HomePage() {
  return (
    <>
      <Hero />
      <Services />
      <CaseStudies />
      <Projects />
      <Clients />
      <About />
      <Contact />
    </>
  );
}

function ServicesPage() {
  return (
    <>
      <Services />
      <Contact />
    </>
  );
}

function ProjectsPage() {
  return (
    <>
      <Projects />
      <Contact />
    </>
  );
}

function CaseStudiesPage() {
  return (
    <>
      <CaseStudies />
      <Contact />
    </>
  );
}

function ClientsPage() {
  return (
    <>
      <Clients />
      <Contact />
    </>
  );
}

function AboutPage() {
  return (
    <>
      <About />
      <Contact />
    </>
  );
}

function ContactPage() {
  return (
    <Contact />
  );
}

export default App;
