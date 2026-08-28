import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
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
import { buildContactEmailLink } from './utils/contactEmail';
import { AzureMigrationModernizationPage } from './pages/AzureMigrationModernizationPage';
import { MicrosoftCopilotConsultingPage } from './pages/MicrosoftCopilotConsultingPage';
import { AIAgentDevelopmentAzurePage } from './pages/AIAgentDevelopmentAzurePage';
import { DotnetModernizationPage } from './pages/DotnetModernizationPage';
import { ForMinistriesPage } from './pages/ForMinistriesPage';
import { AzureCostOptimizationPage } from './pages/AzureCostOptimizationPage';

const strategyEmail = buildContactEmailLink(
  'Business strategy inquiry',
  [
    'Hi King David Consulting,',
    '',
    'I would like to discuss business strategy for AI adoption.',
    '',
    'Business outcome:',
    'Current challenge:',
    'Decision needed:',
    'Timeline:',
    '',
    'Thanks,',
    '[Your name]',
  ].join('\n'),
);

const dataEmail = buildContactEmailLink(
  'Data strategy inquiry',
  [
    'Hi King David Consulting,',
    '',
    'I would like to discuss data readiness and governance.',
    '',
    'Data sources involved:',
    'Governance or access concerns:',
    'Integration boundaries:',
    'Timeline:',
    '',
    'Thanks,',
    '[Your name]',
  ].join('\n'),
);

const adoptionEmail = buildContactEmailLink(
  'Adoption and skilling inquiry',
  [
    'Hi King David Consulting,',
    '',
    'I would like to discuss adoption, rollout, and skilling.',
    '',
    'Who will use it:',
    'Trust or guardrail concerns:',
    'Training needed:',
    'Timeline:',
    '',
    'Thanks,',
    '[Your name]',
  ].join('\n'),
);

const generalEmail = buildContactEmailLink(
  'General inquiry',
  [
    'Hi King David Consulting,',
    '',
    'I would like to discuss an AI strategy or modernization project.',
    '',
    'Best fit area:',
    'Business outcome:',
    'Current constraints:',
    'Timeline:',
    '',
    'Thanks,',
    '[Your name]',
  ].join('\n'),
);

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
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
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
      </Routes>
      </main>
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
        title="Start with the decision in front of you."
        description="Tell us the outcome you want, the constraints you see, and the next decision you need to make."
        primaryAction={{ label: 'Start a use-case review', href: '/contact' }}
        secondaryAction={{ label: 'Explore Azure modernization', href: '/azure-migration-modernization', variant: 'secondary' }}
      />
      <CaseStudies />
      <Clients />
      <Projects />
      <CtaSection
        title="Ready to pressure-test a real use case?"
        description="Start with your business outcome, data path, or adoption constraint. The site creates an email draft that you review before sending."
        primaryAction={{ label: 'Start a use-case review', href: '/contact' }}
        secondaryAction={{ label: 'Email about adoption', href: adoptionEmail, variant: 'secondary' }}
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
        title="A strategy journey for teams that need the next move to be obvious."
        description="Define the business outcome first, make data readiness explicit second, and design adoption third."
        primaryAction={{ label: 'Email about business strategy', href: strategyEmail }}
        secondaryAction={{ label: 'Email about data strategy', href: dataEmail, variant: 'secondary' }}
      />
      <DeliveryProcess />
      <Services />
      <CtaSection
        title="If the next decision is still fuzzy, start with theme clarity."
        description="Use email to share the current workflow, the systems in play, and the strategy decision you need to make across the three themes."
        primaryAction={{ label: 'Email about strategy', href: strategyEmail }}
      />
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
        primaryAction={{ label: 'Email about work', href: generalEmail }}
        secondaryAction={{ label: 'Email about adoption', href: adoptionEmail, variant: 'secondary' }}
      />
      <Projects />
      <CtaSection
        title="Need similar thinking applied to your environment?"
        description="Bring the current stack and the business constraint, then open the email draft that matches the work best."
        primaryAction={{ label: 'Email about work', href: generalEmail }}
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
        primaryAction={{ label: 'Email about proof', href: generalEmail }}
        secondaryAction={{ label: 'Email about strategy', href: strategyEmail, variant: 'secondary' }}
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
        primaryAction={{ label: 'Email about client fit', href: generalEmail }}
        secondaryAction={{ label: 'Email about services', href: strategyEmail, variant: 'secondary' }}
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
        description="Helping organizations navigate AI strategy, data readiness, and modernization work with clearer architecture and stronger results."
        primaryAction={{ label: 'Email about the practice', href: generalEmail }}
        secondaryAction={{ label: 'Email about strategy', href: strategyEmail, variant: 'secondary' }}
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
        title="Start a use-case review with the decision in front of you."
        description="Share the outcome you want to move, then review and send the email draft your browser prepares."
      />
      <Contact />
    </>
  );
}

export default App;
