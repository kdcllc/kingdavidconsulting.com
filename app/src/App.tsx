import { Component, Suspense, lazy, useDeferredValue, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import './App.css';
// Page styles stay in the entry stylesheet: prerendered HTML must be styled before (or without) page chunks.
// The order is the cascade order.
import './components/Home.css';
import './components/Proof.css';
import './components/Stack.css';
import './components/Offers.css';
import './components/MinistriesServed.css';
import './components/OperatingRules.css';
import './components/Capabilities.css';
import './components/WaitlistForm.css';
import './pages/AgentKitPage.css';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { clearReloadGuardSoon, isChunkLoadError, lazyWithPreload, prefetchOnIntent, reloadOnce, routeLoaders } from './routeModules';
import { isAdminPath } from './site/routes';

// Private admin area: its own lazily loaded chunk, never part of the public site bundle.
const AdminPage = lazy(() => import('./admin/AdminPage'));

// Public pages: one chunk each. The page renders from a deferred location, so the current one stays until the next loads.
const HomePage = lazyWithPreload(routeLoaders['/']);
const ServicesPage = lazyWithPreload(routeLoaders['/services']);
const PricingPage = lazyWithPreload(routeLoaders['/pricing']);
const WorkPage = lazyWithPreload(routeLoaders['/work']);
const AIStrategyRoadmapPage = lazyWithPreload(routeLoaders['/ai-strategy-roadmap']);
const AboutPage = lazyWithPreload(routeLoaders['/about']);
const ContactPage = lazyWithPreload(routeLoaders['/contact']);
const ContactStatusPage = lazyWithPreload(routeLoaders['/contact/thank-you']);
const AzureMigrationModernizationPage = lazyWithPreload(routeLoaders['/azure-migration-modernization']);
const MicrosoftCopilotConsultingPage = lazyWithPreload(routeLoaders['/microsoft-copilot-consulting']);
const AIAgentDevelopmentAzurePage = lazyWithPreload(routeLoaders['/ai-agent-development-azure']);
const DotnetModernizationPage = lazyWithPreload(routeLoaders['/dotnet-modernization']);
const ForMinistriesPage = lazyWithPreload(routeLoaders['/for-ministries']);
const AzureCostOptimizationPage = lazyWithPreload(routeLoaders['/azure-cost-optimization']);
const AgentKitPage = lazyWithPreload(routeLoaders['/agent-kit']);
const ForwardDeployedEngineerPage = lazyWithPreload(routeLoaders['/forward-deployed-engineer']);
const FdeVsStaffAugmentationPage = lazyWithPreload(routeLoaders['/fde-vs-staff-augmentation']);
const SampleDeliverablesPage = lazyWithPreload(routeLoaders['/sample-deliverables']);
const ForMicrosoftPartnersPage = lazyWithPreload(routeLoaders['/for-microsoft-partners']);
const PrivacyPage = lazyWithPreload(routeLoaders['/privacy']);

// Only seen if a page renders before its chunk is loaded; keeps the footer from jumping up.
const pageFallback = <div style={{ minHeight: '100vh' }} />;

interface BoundaryProps {
  pathname: string;
  search: string;
  children: ReactNode;
}

/** Keeps the layout up when a page fails to load or render. Navigating elsewhere clears the error. */
export class PageErrorBoundary extends Component<BoundaryProps, { failedAt: string | null }> {
  state: { failedAt: string | null } = { failedAt: null };

  componentDidCatch(error: unknown) {
    this.setState({ failedAt: this.props.pathname });
    if (isChunkLoadError(error)) reloadOnce();
  }

  static getDerivedStateFromError() {
    return { failedAt: '' };
  }

  componentDidUpdate(previous: BoundaryProps) {
    if (this.state.failedAt !== null && previous.pathname !== this.props.pathname) this.setState({ failedAt: null });
  }

  render() {
    if (this.state.failedAt === null) return this.props.children;
    return (
      <section className="page-hero">
        <div className="container" role="alert">
          <h1>This page did not load</h1>
          <p>Check your connection, then try again.</p>
          {/* A plain link: a full page load fetches the current build. */}
          <a href={this.props.pathname + this.props.search} className="cta-button">
            Reload the page
          </a>
        </div>
      </section>
    );
  }
}

/** How long a page must stay pending before the indicator shows, so quick navigations do not flash it. */
const PROGRESS_DELAY_MS = 150;

/** Whether a navigation has been pending long enough to show it. */
function useSlow(pending: boolean): boolean {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setSlow(true), PROGRESS_DELAY_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [pending]);

  return pending && slow;
}

/**
 * Announces and shows that the next page's chunk is loading. The live region stays mounted so screen readers
 * pick up its text. Styled inline: it must not depend on a page chunk.
 */
function NavigationProgress({ visible }: { visible: boolean }) {
  return (
    <div role="status" aria-live="polite">
      {visible && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 10000,
            borderTop: '4px solid var(--accent-color)',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              position: 'fixed',
              bottom: 16,
              left: '50%',
              transform: 'translateX(-50%)',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              padding: '4px 16px',
              background: 'var(--bg-white)',
              color: 'var(--text-dark)',
              borderRadius: 8,
              whiteSpace: 'nowrap',
            }}
          >
            Loading page…
          </span>
        </div>
      )}
    </div>
  );
}

/** Mounts only once the page beside it has rendered. */
function PageShown({ pathname }: { pathname: string }) {
  useEffect(() => clearReloadGuardSoon(), [pathname]);
  return null;
}

function App() {
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  // What is on screen. It lags `location` while the next page's chunk loads (needs a router with useTransitions={false}).
  const shown = useDeferredValue(location);
  const pending = shown.pathname !== location.pathname;
  const { pathname, search, hash } = shown;
  const slow = useSlow(pending);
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

  useEffect(() => prefetchOnIntent(document), []);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 80);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // /admin renders without the site layout (no Navbar/Footer). The prerendered shell is empty and
  // main.tsx mounts it with createRoot, so the Suspense fallback never has to match server markup.
  if (isAdminPath(location.pathname)) {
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
      <NavigationProgress visible={slow} />
      <main
        id="main-content"
        tabIndex={-1}
        ref={mainRef}
        aria-busy={pending || undefined}
        inert={pending}
        style={slow ? { opacity: 0.6, transition: 'opacity 150ms' } : undefined}
      >
        <PageErrorBoundary pathname={pathname} search={search}>
          <Suspense fallback={pageFallback}>
            <Routes location={shown}>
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
              <Route path="/forward-deployed-engineer" element={<ForwardDeployedEngineerPage />} />
              <Route path="/fde-vs-staff-augmentation" element={<FdeVsStaffAugmentationPage />} />
              <Route path="/sample-deliverables" element={<SampleDeliverablesPage />} />
              <Route path="/for-microsoft-partners" element={<ForMicrosoftPartnersPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/waitlist" element={<Navigate to="/agent-kit" replace />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
            <PageShown pathname={pathname} />
          </Suspense>
        </PageErrorBoundary>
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
