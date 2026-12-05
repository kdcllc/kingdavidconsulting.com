import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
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
import { AzureMigrationModernizationPage } from './pages/AzureMigrationModernizationPage';
import { MicrosoftCopilotConsultingPage } from './pages/MicrosoftCopilotConsultingPage';
import { AIAgentDevelopmentAzurePage } from './pages/AIAgentDevelopmentAzurePage';
import { DotnetModernizationPage } from './pages/DotnetModernizationPage';
import { ForMinistriesPage } from './pages/ForMinistriesPage';
import { AzureCostOptimizationPage } from './pages/AzureCostOptimizationPage';
import ContactPage from './pages/ContactPage';
import ContactStatusPage from './pages/ContactStatusPage';
import { AIStrategyRoadmapPage } from './pages/AIStrategyRoadmapPage';
import FaqSection from './components/FaqSection';
import { faqsByPath } from './content/faqs';

function App() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 80);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="App">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Navbar scrolled={scrolled} />
      <main id="main-content">
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/ai-strategy-roadmap" element={<AIStrategyRoadmapPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/contact/thank-you" element={<ContactStatusPage variant="sent" />} />
        <Route path="/contact/error" element={<ContactStatusPage variant="error" />} />
        <Route path="/case-studies" element={<CaseStudiesPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/clients" element={<ClientsPage />} />
        <Route path="/azure-migration-modernization" element={<AzureMigrationModernizationPage />} />
        <Route path="/azure-consulting-north-carolina" element={<Navigate to="/azure-migration-modernization" replace />} />
        <Route path="/microsoft-copilot-consulting" element={<MicrosoftCopilotConsultingPage />} />
        <Route path="/ai-agent-development-azure" element={<AIAgentDevelopmentAzurePage />} />
        <Route path="/dotnet-modernization" element={<DotnetModernizationPage />} />
        <Route path="/for-ministries" element={<ForMinistriesPage />} />
        <Route path="/azure-cost-optimization" element={<AzureCostOptimizationPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </main>
      <Footer />
    </div>
  );
}

function NotFoundPage() {
  return (
    <section className="page-hero">
      <div className="container">
        <h1>Page not found</h1>
        <p>The page you were looking for does not exist or has moved.</p>
        <div className="cta-band-actions">
          <Link to="/" className="cta-button">Back to home</Link>
          <Link to="/contact" className="secondary-button">Contact us</Link>
        </div>
      </div>
    </section>
  );
}

function HomePage() {
  return (
    <>
      <Hero />
      <DeliveryProcess />
      <Services />
      <CtaSection
        title="Start with the decision in front of you."
        description="Tell us the outcome you want, the constraints you see, and the next decision you need to make. We will place you on the readiness path from exploring to realizing value."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
        secondaryAction={{ label: 'See the AI strategy roadmap', href: '/ai-strategy-roadmap', variant: 'secondary' }}
      />
      <CaseStudies />
      <Clients />
      <Projects />
      <CtaSection
        title="Ready to pressure-test a real use case?"
        description="Start with your business outcome, data path, or adoption constraint, and send us a message to work out your next step."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
        secondaryAction={{ label: 'Explore Azure modernization', href: '/azure-migration-modernization', variant: 'secondary' }}
        variant="light"
      />
      <About />
      <FaqSection faqs={faqsByPath['/']} />
      <Contact />
    </>
  );
}

function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="Services"
        title="A strategy journey for teams that need the next move to be obvious."
        description="Whether you are exploring, planning, implementing, scaling, or realizing value, define the business outcome first, make data readiness explicit second, and design adoption third."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
        secondaryAction={{ label: 'See the AI strategy roadmap', href: '/ai-strategy-roadmap', variant: 'secondary' }}
      />
      <DeliveryProcess />
      <Services />
      <CtaSection
        title="If the next decision is still fuzzy, start with value-driver clarity."
        description="Share the current workflow, the systems in play, and the strategy decision you need to make across the five value drivers. Compare where you are against the AI strategy roadmap."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
        secondaryAction={{ label: 'View the AI strategy roadmap', href: '/ai-strategy-roadmap', variant: 'secondary' }}
      />
      <FaqSection faqs={faqsByPath['/services']} />
      <Contact />
    </>
  );
}

function ProjectsPage() {
  return (
    <>
      <PageHero
        eyebrow="Work"
        title="Real work that makes the offer tangible."
        description="See how the work connects to business strategy, data readiness, and adoption planning."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
        secondaryAction={{ label: 'See the AI strategy roadmap', href: '/ai-strategy-roadmap', variant: 'secondary' }}
      />
      <Projects />
      <CtaSection
        title="Need similar thinking applied to your environment?"
        description="Bring the current stack and the business constraint, and send us a message to talk through the best fit."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
      />
      <Contact />
    </>
  );
}

function CaseStudiesPage() {
  return (
    <>
      <PageHero
        eyebrow="Proof"
        title="Proof organized by what clients need."
        description="This page surfaces proof that shows how the offer translates into clear priorities, data readiness, and adoption planning."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
        secondaryAction={{ label: 'View services', href: '/services', variant: 'secondary' }}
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
        eyebrow="Clients"
        title="Organizations that have trusted the work."
        description="Microsoft-friendly delivery, Azure readiness, and practical implementation patterns that support enterprise adoption."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
        secondaryAction={{ label: 'View services', href: '/services', variant: 'secondary' }}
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
        title="A focused practice with a practical point of view on modern transformation."
        description="Helping organizations at every readiness stage, from exploring AI to realizing value, with clearer architecture, data readiness, and modernization work."
        primaryAction={{ label: 'Start a conversation', href: '/contact' }}
        secondaryAction={{ label: 'See the AI strategy roadmap', href: '/ai-strategy-roadmap', variant: 'secondary' }}
      />
      <About />
      <DeliveryProcess />
      <Contact />
    </>
  );
}

export default App;
