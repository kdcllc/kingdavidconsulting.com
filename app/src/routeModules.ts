// One lazily loaded chunk per public page, plus the preloading that keeps prerendered HTML hydratable.
import { createElement, lazy, useState } from 'react';
import type { ComponentType } from 'react';

type Loader<P> = () => Promise<{ default: ComponentType<P> }>;

interface Entry {
  component?: unknown;
  pending?: Promise<void> | undefined;
}

/** A loader whatever its component's props. */
type AnyLoader = () => Promise<{ default: unknown }>;

const entries = new Map<AnyLoader, Entry>();

function entryOf(loader: AnyLoader): Entry {
  let entry = entries.get(loader);
  if (!entry) entries.set(loader, (entry = {}));
  return entry;
}

/** Imports the module once and caches its component; a failed import can be retried. */
function load(loader: AnyLoader): Promise<void> {
  const entry = entryOf(loader);
  entry.pending ??= loader().then(
    (module) => {
      entry.component = module.default;
    },
    (error: unknown) => {
      entry.pending = undefined;
      throw error;
    },
  );
  return entry.pending;
}

/** Like React.lazy, but renders synchronously once the module is loaded (server render and hydration). */
export function lazyWithPreload<P extends object>(loader: Loader<P>) {
  const entry = entryOf(loader);
  const Deferred = lazy(async () => {
    await load(loader);
    return { default: entry.component as ComponentType<P> };
  });
  return function Preloadable(props: P) {
    // Chosen once per mount: switching from Deferred to the loaded component later would remount the page.
    const [Component] = useState(() => (entry.component ?? Deferred) as ComponentType<P>);
    return createElement(Component, props);
  };
}

const contactStatus = () => import('./pages/ContactStatusPage');

export const routeLoaders = {
  '/': () => import('./pages/HomePage').then((m) => ({ default: m.HomePage })),
  '/services': () => import('./pages/ServicesPage').then((m) => ({ default: m.ServicesPage })),
  '/pricing': () => import('./pages/PricingPage').then((m) => ({ default: m.PricingPage })),
  '/work': () => import('./pages/WorkPage').then((m) => ({ default: m.WorkPage })),
  '/ai-strategy-roadmap': () => import('./pages/AIStrategyRoadmapPage').then((m) => ({ default: m.AIStrategyRoadmapPage })),
  '/about': () => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
  '/contact': () => import('./pages/ContactPage'),
  '/contact/thank-you': contactStatus,
  '/contact/error': contactStatus,
  '/azure-migration-modernization': () =>
    import('./pages/AzureMigrationModernizationPage').then((m) => ({ default: m.AzureMigrationModernizationPage })),
  '/microsoft-copilot-consulting': () =>
    import('./pages/MicrosoftCopilotConsultingPage').then((m) => ({ default: m.MicrosoftCopilotConsultingPage })),
  '/ai-agent-development-azure': () =>
    import('./pages/AIAgentDevelopmentAzurePage').then((m) => ({ default: m.AIAgentDevelopmentAzurePage })),
  '/dotnet-modernization': () => import('./pages/DotnetModernizationPage').then((m) => ({ default: m.DotnetModernizationPage })),
  '/for-ministries': () => import('./pages/ForMinistriesPage').then((m) => ({ default: m.ForMinistriesPage })),
  '/azure-cost-optimization': () => import('./pages/AzureCostOptimizationPage').then((m) => ({ default: m.AzureCostOptimizationPage })),
  '/agent-kit': () => import('./pages/AgentKitPage').then((m) => ({ default: m.AgentKitPage })),
  '/forward-deployed-engineer': () =>
    import('./pages/ForwardDeployedEngineerPage').then((m) => ({ default: m.ForwardDeployedEngineerPage })),
  '/fde-vs-staff-augmentation': () => import('./pages/FdeVsStaffAugmentationPage').then((m) => ({ default: m.FdeVsStaffAugmentationPage })),
  '/sample-deliverables': () => import('./pages/SampleDeliverablesPage').then((m) => ({ default: m.SampleDeliverablesPage })),
  '/for-microsoft-partners': () => import('./pages/ForMicrosoftPartnersPage').then((m) => ({ default: m.ForMicrosoftPartnersPage })),
  '/privacy': () => import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
};

/** Loads the page chunk for `pathname`, matched like the router (any case, trailing slash). No-op for unknown paths. */
export function preloadRoute(pathname: string): Promise<void> {
  const path = pathname.toLowerCase().replace(/(?<=.)\/+$/, '');
  return Object.hasOwn(routeLoaders, path) ? load(routeLoaders[path as keyof typeof routeLoaders]) : Promise.resolve();
}

let prefetching = 0;

/** Whether an intent prefetch is in flight. Its failure must not reload the page the visitor is still on. */
export const isPrefetching = () => prefetching > 0;

const INTENT_EVENTS = ['pointerover', 'pointerdown', 'focusin', 'touchstart'] as const;

/** Fetches a page's chunk when a link to it is hovered, focused or touched. Returns the cleanup function. */
export function prefetchOnIntent(doc: Document, preload: (pathname: string) => Promise<void> = preloadRoute): () => void {
  const seen = new Set<string>();
  const onIntent = (event: Event) => {
    const href = event.target instanceof Element ? event.target.closest('a[href]')?.getAttribute('href') : null;
    if (!href?.startsWith('/')) return;
    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin || seen.has(url.pathname)) return;
    seen.add(url.pathname);
    prefetching += 1;
    // A failure is left for the navigation itself to report.
    void preload(url.pathname)
      .catch(() => {})
      .finally(() => (prefetching -= 1));
  };
  for (const type of INTENT_EVENTS) doc.addEventListener(type, onIntent, { passive: true });
  return () => {
    for (const type of INTENT_EVENTS) doc.removeEventListener(type, onIntent);
  };
}

export async function preloadAllRoutes(): Promise<void> {
  await Promise.all(Object.values(routeLoaders).map((loader) => load(loader)));
}

/** The page module (and so the chunk name) behind each route, for the prerendered modulepreload link. */
export const routePageModules: Record<keyof typeof routeLoaders, string> = {
  '/': 'HomePage',
  '/services': 'ServicesPage',
  '/pricing': 'PricingPage',
  '/work': 'WorkPage',
  '/ai-strategy-roadmap': 'AIStrategyRoadmapPage',
  '/about': 'AboutPage',
  '/contact': 'ContactPage',
  '/contact/thank-you': 'ContactStatusPage',
  '/contact/error': 'ContactStatusPage',
  '/azure-migration-modernization': 'AzureMigrationModernizationPage',
  '/microsoft-copilot-consulting': 'MicrosoftCopilotConsultingPage',
  '/ai-agent-development-azure': 'AIAgentDevelopmentAzurePage',
  '/dotnet-modernization': 'DotnetModernizationPage',
  '/for-ministries': 'ForMinistriesPage',
  '/azure-cost-optimization': 'AzureCostOptimizationPage',
  '/agent-kit': 'AgentKitPage',
  '/forward-deployed-engineer': 'ForwardDeployedEngineerPage',
  '/fde-vs-staff-augmentation': 'FdeVsStaffAugmentationPage',
  '/sample-deliverables': 'SampleDeliverablesPage',
  '/for-microsoft-partners': 'ForMicrosoftPartnersPage',
  '/privacy': 'PrivacyPage',
};

// Recovery from a page chunk that fails to load (a new deploy removed it, or the network dropped).

const RELOAD_KEY = 'kdc:chunk-reload';
/** How long a page must stay up without a chunk error before another automatic reload is allowed. */
export const RELOAD_GUARD_MS = 10_000;

let reloading = false;
let chunkFailed = false;

/** Indirection so tests can observe the reload. */
export const browser = { reload: () => window.location.reload() };

export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /ChunkLoadError|dynamically imported module|module script failed|Unable to preload/i.test(`${error.name} ${error.message}`);
}

/**
 * Reloads the page to pick up the current build, at most once until a page has stayed up.
 * Returns whether this page is being reloaded. Without sessionStorage there is no guard, so no reload.
 */
export function reloadOnce(): boolean {
  chunkFailed = true;
  if (reloading) return true;
  try {
    if (sessionStorage.getItem(RELOAD_KEY)) return false;
    sessionStorage.setItem(RELOAD_KEY, '1');
  } catch {
    return false;
  }
  reloading = true;
  browser.reload();
  return true;
}

/**
 * Call when a page has rendered; returns the cancel function. The guard is cleared only after a quiet
 * spell: a chunk that fails just after the page renders must not start a reload loop.
 */
export function clearReloadGuardSoon(): () => void {
  const timer = setTimeout(() => {
    if (chunkFailed) return;
    try {
      sessionStorage.removeItem(RELOAD_KEY);
    } catch {
      // No storage, no guard to clear.
    }
  }, RELOAD_GUARD_MS);
  return () => clearTimeout(timer);
}

/**
 * Hydrates once the page chunk has loaded. If it cannot load, reloads once; failing that, renders the
 * app fresh so the error boundary offers a way out.
 */
export async function startRoute(preload: () => Promise<void>, hydrate: () => void, renderFresh: () => void): Promise<void> {
  try {
    await preload();
  } catch {
    if (!reloadOnce()) renderFresh();
    return;
  }
  hydrate();
}
