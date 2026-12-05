# Development guide (React + Vite app)

The `app/` folder holds the React frontend for King David Consulting LLC. It is built with Vite + TypeScript and configured as an installable Progressive Web App (PWA).

## Scripts

Run these commands from the `app/` folder (`cd app`), or from the repo root with `npm --prefix app run <script>`. Install dependencies first with `npm install` (or `npm --prefix app install`).

```bash
# Start dev server (http://localhost:5173)
npm run dev

# Build for production (tsc, vite build, then scripts/prerender.mjs)
npm run build

# Serve the built site (app/dist) locally on port 4173
npm run serve:dist

# Run checks against the built site
npm run verify:dist

# Lint
npm run lint

# Tests (vitest, watch mode)
npm test

# Tests, single run
npm test -- --run

# Tests with coverage
npm run test:coverage
```

CI runs lint, tests, build and `verify:dist` on pull requests (`.github/workflows/ci.yml`), plus a gitleaks secret scan.

`npm run build` generates `sw.js`, the manifest, static HTML per route (`dist/<path>/index.html`), `dist/404.html`, `sitemap.xml`, per-page markdown (`/<path>.md`, home `/index.md`) and `llms-full.txt`.

`npm run serve:dist` serves folder indexes, 301-redirects a trailing slash and returns `404.html` with status 404. It does not apply the routes/redirects in `staticwebapp.config.json`.

`npm run preview` (`vite preview`) does not serve the per-route prerendered HTML (it falls back to the home page), so use `npm run serve:dist` to check the built site.

## PWA

- Installable on desktop and mobile (Add to Home Screen)
- The service worker precaches JS, CSS and images, and caches images and Google Fonts at runtime with a CacheFirst strategy; it does not precache HTML and has no navigation fallback, so pages need the network (there is no offline page browsing)
- `registerType: 'autoUpdate'` in `app/vite.config.ts`, so a new service worker activates automatically; `app/src/main.tsx` also registers an `onNeedRefresh` handler that asks to reload

## Configuration

- PWA is configured in `app/vite.config.ts` using `vite-plugin-pwa`.
- Icons are in `app/public/images/logos/` (`icon192x192.png`, `icon512x512.png`).
- Key meta tags (theme color, Apple status bar) are in `app/index.html`.
- Contact links to a Microsoft Bookings page that opens in a new tab (see `app/src/site/contact.ts`); only shared `/book/` pages are embedded as an iframe, because "Bookings with me" pages cannot be framed outside Microsoft sites. `VITE_BOOKINGS_URL` is optional and read at build time; the default is `https://bookings.cloud.microsoft/bookwithme/user/3adc73b7d73b4d5a9feb5af8cdb2d680@kingdavidconsulting.com/meetingtype/SVRwCe7HMUGxuT6WGxi68g2?anonymous`. It must be https on bookings.cloud.microsoft, outlook.office.com or outlook.office365.com, otherwise the site falls back to email.

## Analytics

- Microsoft Clarity is initialized in `app/src/main.tsx`. Replace the site ID if needed.

## Environment

- Frontend env vars must start with `VITE_`. See the root [README](../README.md) for details.
- `VITE_BOOKINGS_URL` is a build-time variable, not an Azure Static Web App setting. Deployment details are in [deployment.md](deployment.md).

## Clients Logos

To display client logos consistently, the site includes a `Clients` section that loads logos from `app/public/images/clients-logos`.

### Add or Update Logos

1. Add logo files (webp format recommended) to `app/public/images/clients-logos`
2. Update `app/public/images/clients-logos/logos.json` with the new logo metadata:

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
