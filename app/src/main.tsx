import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.tsx';
import { RouteHead } from './utils/seo.tsx';
import Clarity from '@microsoft/clarity';
import { registerSW } from 'virtual:pwa-register';
import { isAdminPath, shouldTrack } from './site/routes';

// Initialize Microsoft Clarity, never on the private admin area. This runs once per full page load,
// so the guard relies on /admin being opened directly (no public page links to it).
if (shouldTrack(location.pathname)) {
  Clarity.init('uewdm8zk19');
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
    <BrowserRouter>
      <RouteHead />
      <App />
    </BrowserRouter>
  </StrictMode>
);

// The admin shell is prerendered with an empty root, so it is always mounted fresh.
if (!isAdminPath(location.pathname) && container.hasChildNodes()) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
