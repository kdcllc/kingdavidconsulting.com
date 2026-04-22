import { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import './App.css';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Services from './components/Services';
import DeliveryProcess from './components/DeliveryProcess';
import CtaSection from './components/CtaSection';
import CaseStudies from './components/CaseStudies';
import Projects from './components/Projects';
import Clients from './components/Clients';
import About from './components/About';
import Contact from './components/Contact';
import Footer from './components/Footer';
import PageHero from './components/PageHero';

function App() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'ProfessionalService',
      name: 'King David Consulting LLC',
      url: 'https://kingdavidconsulting.com',
      logo: 'https://kingdavidconsulting.com/images/logos/site-logo-small.png',
      description:
        'Agentic AI consulting and Azure migration services for teams that need practical modernization, Microsoft-aligned architecture, and delivery-ready software.',
      sameAs: ['https://tech.kingdavidconsulting.com', 'https://github.com/kdcllc'],
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'US',
      },
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'sales',
        url: 'https://kingdavidconsulting.com/contact',
      },
      knowsAbout: [
        'AI Agents',
        'Agentic AI',
        'Azure Migration',
        'Azure Modernization',
        'Microsoft Fabric',
        'Cloud Computing',
        'Software Development',
        'Business Transformation',
      ],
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
      setScrolled(window.scrollY > 80);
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
      <DeliveryProcess />
      <Services />
      <CtaSection
        title="Not sure what the next step should be yet?"
        description="Start with the readiness conversation. Use the intake note to outline the workflow, blocker, and whether the immediate need feels like assessment, prioritization, or a controlled pilot."
        primaryAction={{ label: 'Start the readiness conversation', href: '/contact' }}
        secondaryAction={{ label: 'Browse the proof library', href: '/case-studies', variant: 'secondary' }}
      />
      <CaseStudies />
      <Clients />
      <Projects />
      <CtaSection
        title="Want repo-backed proof that matches the step you are in?"
        description="Review the public repos and working proof, then use the intake form to describe what you are assessing, prioritizing, or testing."
        primaryAction={{ label: 'Start with contact', href: '/contact' }}
        secondaryAction={{ label: 'Browse projects by step', href: '/projects', variant: 'secondary' }}
        variant="light"
      />
      <About />
      <Contact />
    </>
  );
}

function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="Services"
        title="A 3-step AI readiness journey for teams that need the next move to be obvious."
        description="Assess maturity first, prioritize the use case second, and test in a sandbox or pilot third so the service story matches the real buying path."
        primaryAction={{ label: 'Start with the intake form', href: '/contact' }}
        secondaryAction={{ label: 'See repo-backed proof', href: '/projects', variant: 'secondary' }}
      />
      <DeliveryProcess />
      <Services />
      <CtaSection
        title="If the next decision is still fuzzy, start with step clarity."
        description="Use the contact page to share the current workflow, the Microsoft stack in play, and the next decision you need to make across the three readiness steps."
        primaryAction={{ label: 'Start the conversation', href: '/contact' }}
      />
      <Contact />
    </>
  );
}

function ProjectsPage() {
  return (
    <>
      <PageHero
        eyebrow="Projects"
        title="Public repos mapped to the 3-step readiness journey."
        description="See how open-source work supports readiness diagnostics, use-case prioritization, and controlled pilots across Azure, .NET, Microsoft Fabric, and agent workflows."
        primaryAction={{ label: 'Share your context in an intake message', href: '/contact' }}
        secondaryAction={{ label: 'Browse proof patterns', href: '/case-studies', variant: 'secondary' }}
      />
      <Projects />
      <CtaSection
        title="Need similar thinking applied to your environment?"
        description="Bring the current stack and the business constraint. The conversation can start from readiness, use-case framing, or a pilot that needs structure."
        primaryAction={{ label: 'Contact King David Consulting', href: '/contact' }}
      />
      <Contact />
    </>
  );
}

function CaseStudiesPage() {
  return (
    <>
      <PageHero
        eyebrow="Proof library"
        title="Use-case templates and working proof organized by journey stage."
        description="This page replaces generic case-study framing with repo-backed patterns that show what can be assessed, prioritized, and tested without inventing outcomes."
        primaryAction={{ label: 'Start the intake process', href: '/contact' }}
        secondaryAction={{ label: 'View projects by step', href: '/projects', variant: 'secondary' }}
      />
      <CaseStudies />
      <Projects />
      <Contact />
    </>
  );
}

function ClientsPage() {
  return (
    <>
      <PageHero
        eyebrow="Clients and ecosystem"
        title="Trust signals backed by public work and Microsoft alignment."
        description="Client logos live alongside the 3-step readiness framework, public repos, and working proof patterns visible across the site."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
        secondaryAction={{ label: 'See services', href: '/services', variant: 'secondary' }}
      />
      <Clients />
      <About />
      <Contact />
    </>
  );
}

function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About"
        title="A focused practice with a practical point of view on modern delivery."
        description="Helping organizations navigate agentic AI, Azure migration, and modernization work with clearer architecture, stronger proof, and fewer empty claims."
        primaryAction={{ label: 'Get in touch', href: '/contact' }}
        secondaryAction={{ label: 'Browse services', href: '/services', variant: 'secondary' }}
      />
      <About />
      <DeliveryProcess />
      <Contact />
    </>
  );
}

function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Start the intake with your current workflow and next decision."
        description="Whether you need maturity assessment, use-case prioritization, or a sandbox or pilot, use the 3-step framework to give the message enough context for a useful first call."
      />
      <Contact />
    </>
  );
}

export default App;
