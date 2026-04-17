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
      <Services />
      <CtaSection
        title="Need a plan before you commit to a larger build?"
        description="Start with a focused conversation around your AI use case, Azure migration blockers, or modernization architecture so the next move is obvious."
        primaryAction={{ label: 'Talk through the project', href: '/contact' }}
        secondaryAction={{ label: 'See working proof', href: '/case-studies', variant: 'secondary' }}
      />
      <DeliveryProcess />
      <CaseStudies />
      <Clients />
      <Projects />
      <CtaSection
        title="Want the technical proof behind the pitch?"
        description="Review the public repos, then use the contact form to talk through how those patterns could support your own AI or Azure modernization work."
        primaryAction={{ label: 'Start with contact', href: '/contact' }}
        secondaryAction={{ label: 'Browse projects', href: '/projects', variant: 'secondary' }}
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
        title="Agentic AI and Azure modernization services built for clarity, not fluff."
        description="The services page should make it easy to understand what kind of help is available, where Azure migration fits, and how the engagement can move toward real implementation."
        primaryAction={{ label: 'Book an intro call', href: '/contact' }}
        secondaryAction={{ label: 'See public proof', href: '/projects', variant: 'secondary' }}
      />
      <Services />
      <DeliveryProcess />
      <CtaSection
        title="If the business case is clear, the next step should be too."
        description="Use the contact page to outline the workflow, current system, and modernization pressure so the first discussion starts in the right place."
        primaryAction={{ label: 'Start the intake', href: '/contact' }}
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
        title="Open-source work that makes the delivery story easier to trust."
        description="These public repositories help show how the practice thinks about .NET, AI agents, Microsoft Fabric, and maintainable architecture."
        primaryAction={{ label: 'Discuss your project', href: '/contact' }}
        secondaryAction={{ label: 'Read case studies', href: '/case-studies', variant: 'secondary' }}
      />
      <Projects />
      <CtaSection
        title="Need similar thinking applied to your environment?"
        description="Bring the current stack and the business constraint. The conversation can start from architecture, migration planning, or an AI use case that needs structure."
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
        eyebrow="Case studies"
        title="Examples that stay grounded in public work instead of inflated claims."
        description="The goal here is to show believable solution patterns for agentic AI and Azure-aligned delivery without inventing outcomes that are not in the repo."
        primaryAction={{ label: 'Talk through your use case', href: '/contact' }}
        secondaryAction={{ label: 'View projects', href: '/projects', variant: 'secondary' }}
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
        title="Trust signals supported by the assets already on the site."
        description="The logos here work best alongside the delivery process, public projects, and Microsoft ecosystem alignment already visible across the rest of the site."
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
        title="A small practice with a practical point of view on modern delivery."
        description="The positioning is straightforward: help organizations navigate agentic AI, Azure migration, and modernization work with clearer architecture and fewer empty claims."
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
        title="Use the intake form to start with the real problem."
        description="Whether the immediate need is agentic AI delivery, Azure migration planning, or modernization architecture, the goal is to make the first step easy."
      />
      <Contact />
    </>
  );
}

export default App;
