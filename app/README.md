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
- Contact form API is configured in `staticwebapp.config.json` (routes `/api/contact` to backend handler).

## Analytics

- Microsoft Clarity is initialized in `src/main.tsx`. Replace the site ID if needed.

## Environment

- Frontend env vars must start with `VITE_`. See root README for details.
- Backend API env vars are configured in Azure Static Web App settings (see [../DEPLOYMENT_SETUP.md](../DEPLOYMENT_SETUP.md)).

## Clients Logos

To display client logos consistently, the site includes a `Clients` section that loads logos from `public/images/clients-logos`.

### Add or Update Logos

1. Add logo files (webp format recommended) to `public/images/clients-logos`
2. Update `public/images/clients-logos/logos.json` with the new logo metadata:

```json
{
  "name": "company-name",
  "alt": "Company Name logo",
  "src": "/images/clients-logos/company-name.webp",
  "width": 200,
  "height": 60,
  "aspect": 3.33
}
```

Notes:
- Logos are rendered in a consistent rail height (60px) with grayscale-to-color hover effect.
- Use transparent backgrounds for best results.
- Recommended dimensions: 200x60px (or maintain 3.33 aspect ratio).
