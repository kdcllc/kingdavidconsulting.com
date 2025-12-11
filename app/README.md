# App (React + Vite)

This is the React frontend for King David Consulting LLC. It is built with Vite + TypeScript and configured as a Progressive Web App (PWA) with offline support.

## Scripts

```bash
# Start dev server
npm run dev

# Build for production (generates sw.js and manifest)
npm run build

# Preview production build locally (service worker active)
npm run preview
```

## PWA & Offline

- Installable on desktop and mobile (Add to Home Screen)
- Offline caching via Workbox; images and fonts use CacheFirst strategies
- Auto-update with prompt when a new version is available

### Test Offline

1. Run `npm run build` then `npm run preview`.
2. Open Chrome DevTools → Application → Service Workers.
3. Check "Offline" and reload — the app should still work.

## Configuration

- PWA is configured in `vite.config.ts` using `vite-plugin-pwa`.
- Icons are in `public/images/logos/` (`icon192x192.png`, `icon512x512.png`).
- Key meta tags (theme color, Apple status bar) are in `index.html`.

## Analytics

- Microsoft Clarity is initialized in `src/main.tsx`. Replace the site ID if needed.

## Environment

- Frontend env vars must start with `VITE_`. See root README for details.
