# App (React + Vite)

This is the React frontend for King David Consulting LLC. It is built with Vite + TypeScript and configured as an installable Progressive Web App (PWA).

## Scripts

```bash
# Start dev server
npm run dev

# Build for production (tsc, vite build, then scripts/prerender.mjs)
npm run build

# Serve the built site (app/dist) locally on port 4173
npm run serve:dist

# Run checks against the built site
npm run verify:dist
```

`npm run build` generates `sw.js`, the manifest, static HTML per route (`dist/<path>/index.html`), `dist/404.html`, `sitemap.xml`, per-page markdown (`/<path>.md`, home `/index.md`) and `llms-full.txt`.

`npm run serve:dist` serves folder indexes, 301-redirects a trailing slash and returns `404.html` with status 404. It does not apply the routes/redirects in `staticwebapp.config.json`.

`npm run preview` (`vite preview`) does not serve the per-route prerendered HTML (it falls back to the home page), so use `npm run serve:dist` to check the built site.

## PWA

- Installable on desktop and mobile (Add to Home Screen)
- The service worker precaches JS, CSS and images, and caches images and Google Fonts at runtime with a CacheFirst strategy; it does not precache HTML and has no navigation fallback, so pages need the network (there is no offline page browsing)
- `registerType: 'autoUpdate'` in `vite.config.ts`, so a new service worker activates automatically; `src/main.tsx` also registers an `onNeedRefresh` handler that asks to reload

## Configuration

- PWA is configured in `vite.config.ts` using `vite-plugin-pwa`.
- Icons are in `public/images/logos/` (`icon192x192.png`, `icon512x512.png`).
- Key meta tags (theme color, Apple status bar) are in `index.html`.
- Contact is a Microsoft Bookings embed (see `src/site/contact.ts`). `VITE_BOOKINGS_URL` is optional and read at build time; the default is `https://bookings.cloud.microsoft/book/karpov@kingdavidconsulting.com/`. It must be https on bookings.cloud.microsoft, outlook.office.com or outlook.office365.com, otherwise the site falls back to email.

## Analytics

- Microsoft Clarity is initialized in `src/main.tsx`. Replace the site ID if needed.

## Environment

- Frontend env vars must start with `VITE_`. See root README for details.
- `VITE_BOOKINGS_URL` is a build-time variable, not an Azure Static Web App setting. Deployment details are in [../DEPLOYMENT_SETUP.md](../DEPLOYMENT_SETUP.md).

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
