import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.tsx';
import { isPrefetching, preloadRoute, reloadOnce, startRoute } from './routeModules';
import { RouteHead } from './utils/seo.tsx';
import { PageViewTracker } from './site/pageView';
import Clarity from '@microsoft/clarity';
import { registerSW } from 'virtual:pwa-register';
import { isAdminPath, shouldTrack } from './site/routes';
import { captureAttribution, readAttribution, sessionStore } from './utils/attribution';

// This runs once per full page load, so the admin guard relies on /admin being opened directly
// (no public page links to it).
if (!isAdminPath(location.pathname)) {
  // Remember where this visit came from (first touch), for the contact form and Clarity filters.
  const store = sessionStore();
  captureAttribution(location, document.referrer, store);

  // Initialize Microsoft Clarity, on production hosts only.
  if (shouldTrack(location.pathname, location.hostname)) {
    Clarity.init('uewdm8zk19');

    const attribution = readAttribution(store);
    if (attribution?.source) Clarity.setTag('utm_source', attribution.source);
    if (attribution?.campaign) Clarity.setTag('utm_campaign', attribution.campaign);
  }
}

// Register service worker for PWA functionality
const updateSW = registerSW({
  onNeedRefresh() {
    if (confirm('New content available. Reload?')) {
      updateSW(true);
    }
  },
  onOfflineReady() {
    console.log('App ready to work offline');
  },
});

const container = document.getElementById('root')!;
const app = (
  <StrictMode>
    {/* Urgent location updates: App defers them itself, so it can show that the next page is loading. */}
    <BrowserRouter useTransitions={false}>
      <RouteHead />
      <PageViewTracker />
      <App />
    </BrowserRouter>
  </StrictMode>
);

// Vite reports a chunk or stylesheet of a dynamic import that failed to load.
window.addEventListener('vite:preloadError', () => {
  if (!isPrefetching()) reloadOnce();
});

// The admin shell is prerendered with an empty root, so it is always mounted fresh.
const renderFresh = () => createRoot(container).render(app);
if (!isAdminPath(location.pathname) && container.hasChildNodes()) {
  // This page's chunk loads first so hydration matches the server markup.
  await startRoute(
    () => preloadRoute(location.pathname),
    () => hydrateRoot(container, app),
    renderFresh,
  );
} else {
  renderFresh();
}
