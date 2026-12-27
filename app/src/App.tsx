import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import './App.css';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { HomePage } from './pages/HomePage';
import { ServicesPage } from './pages/ServicesPage';
import { AboutPage } from './pages/AboutPage';
import { WorkPage } from './pages/WorkPage';
import { PricingPage } from './pages/PricingPage';
import { AzureMigrationModernizationPage } from './pages/AzureMigrationModernizationPage';
import { MicrosoftCopilotConsultingPage } from './pages/MicrosoftCopilotConsultingPage';
import { AIAgentDevelopmentAzurePage } from './pages/AIAgentDevelopmentAzurePage';
import { DotnetModernizationPage } from './pages/DotnetModernizationPage';
import { ForMinistriesPage } from './pages/ForMinistriesPage';
import { AzureCostOptimizationPage } from './pages/AzureCostOptimizationPage';
import ContactPage from './pages/ContactPage';
import ContactStatusPage from './pages/ContactStatusPage';
import { AIStrategyRoadmapPage } from './pages/AIStrategyRoadmapPage';
import { AgentKitPage } from './pages/AgentKitPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { isAdminPath } from './site/routes';

// Private admin area: its own lazily loaded chunk, never part of the public site bundle.
const AdminPage = lazy(() => import('./admin/AdminPage'));

function App() {
  const [scrolled, setScrolled] = useState(false);
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const mainRef = useRef<HTMLElement>(null);
  const previousPathname = useRef(pathname);

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    if (hash) {
      // Cross-page hash links: the target renders with the new route, so scroll it into view after render.
      const el = document.getElementById(hash.slice(1));
      if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView();
      return;
    }
    // Leave back/forward navigations to the browser (scroll restoration).
    if (navigationType === 'POP') return;
    mainRef.current?.focus({ preventScroll: true });
    // Chromium can still apply the CSS smooth scrolling and stop short of the top, so force `auto` for this scroll.
    const root = document.documentElement;
    const scrollBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      // Older Safari rejects the 'instant' behavior value.
      window.scrollTo(0, 0);
    } finally {
      root.style.scrollBehavior = scrollBehavior;
    }
  }, [pathname, hash, navigationType]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 80);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // /admin renders without the site layout (no Navbar/Footer). The prerendered shell is empty and
  // main.tsx mounts it with createRoot, so the Suspense fallback never has to match server markup.
  if (isAdminPath(pathname)) {
    return (
      <Suspense fallback={null}>
        <AdminPage />
      </Suspense>
    );
  }

  return (
    <div className="App">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Navbar scrolled={scrolled} />
      <main id="main-content" tabIndex={-1} ref={mainRef}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/ai-strategy-roadmap" element={<AIStrategyRoadmapPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/contact/thank-you" element={<ContactStatusPage variant="sent" />} />
          <Route path="/contact/error" element={<ContactStatusPage variant="error" />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/work" element={<WorkPage />} />
          <Route path="/case-studies" element={<Navigate to="/work" replace />} />
          <Route path="/projects" element={<Navigate to="/work" replace />} />
          <Route path="/clients" element={<Navigate to="/work" replace />} />
          <Route path="/azure-migration-modernization" element={<AzureMigrationModernizationPage />} />
          <Route path="/azure-consulting-north-carolina" element={<Navigate to="/azure-migration-modernization" replace />} />
          <Route path="/microsoft-copilot-consulting" element={<MicrosoftCopilotConsultingPage />} />
          <Route path="/ai-agent-development-azure" element={<AIAgentDevelopmentAzurePage />} />
          <Route path="/dotnet-modernization" element={<DotnetModernizationPage />} />
          <Route path="/for-ministries" element={<ForMinistriesPage />} />
          <Route path="/azure-cost-optimization" element={<AzureCostOptimizationPage />} />
          <Route path="/agent-kit" element={<AgentKitPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/waitlist" element={<Navigate to="/agent-kit" replace />} />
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
          <Link to="/" className="cta-button">
            Back to home
          </Link>
          <Link to="/contact" className="secondary-button">
            Contact us
          </Link>
        </div>
      </div>
    </section>
  );
}

export default App;
