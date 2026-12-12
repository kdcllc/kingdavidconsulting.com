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

CI runs lint, tests, build and `verify:dist` on pull requests (`.github/workflows/ci.yml`), then installs, lints, typechecks, tests and builds the `api/` project, plus a gitleaks secret scan.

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
- Contact is a form (`app/src/components/ContactForm.tsx`) that posts JSON to `POST /api/contact`, served by the managed function `contact` in `api/`. Before sending, the form fetches a quick-check question from `GET /api/challenge` (function `challenge`) and posts `challengeToken` and `challengeAnswer` with the message. The shared contract (topics, limits, honeypot field, validation, and the challenge endpoint and fields) lives in `api/src/shared/contract.ts` and is re-exported to the app by `app/src/site/contactContract.ts`. JavaScript is required to send: without it the prerendered submit button is disabled, and a form-encoded POST without a challenge token is redirected to `/contact/error` (`/contact/thank-you` only for the silent fake success on honeypot or spam hits).

## Analytics

- Microsoft Clarity is initialized in `app/src/main.tsx`, but not on `/admin` (`shouldTrack` in `app/src/site/routes.ts`). Replace the site ID if needed.

## Environment

- Frontend env vars must start with `VITE_`. See the root [README](../README.md) for details.
- The contact API reads its settings from app settings, not `VITE_` variables. Locally, copy `api/local.settings.example.json` to `api/local.settings.json` (gitignored) and fill in the values (`ACS_CONNECTION_STRING`, `STORAGE_CONNECTION_STRING`, `MAIL_FROM`, `CONTACT_TO`, `IP_HASH_SALT`, `CHALLENGE_SECRET`; the example file has `"CHALLENGE_SECRET": "<random-secret>"`). Install the API with `npm --prefix api ci`. The API scripts are `build`, `test`, `typecheck`, `lint` (ESLint) and `start`; `npm --prefix api start` runs only the API with Azure Functions Core Tools (`func start`).
- The Vite dev server is allowed to read `api/src/shared` (`server.fs.allow` in `app/vite.config.ts`).
- Production app settings, the Infrastructure workflow and owner setup are in [deployment.md](deployment.md) and [contact-setup.md](contact-setup.md).

## Run the site and API together

1. Install Azure Functions Core Tools v4: `npm i -g azure-functions-core-tools@4`, or the package for your OS.
2. Build the API: `npm --prefix api ci && npm --prefix api run build`.
3. Start the Vite dev server: `npm --prefix app run dev` (`http://localhost:5173`).
4. From the repository root: `npx @azure/static-web-apps-cli start`.

`swa-cli.config.json` sets `appLocation` to `app`, `apiLocation` to `api`, `outputLocation` to `dist`, `appBuildCommand` to `npm run build`, and `appDevserverUrl` to `http://localhost:5173`. It has no dev server start command, so the SWA CLI proxies the Vite server you started, runs the API with Core Tools, and serves both on `http://localhost:4280`.

## Clients Logos

To display client logos consistently, the site includes a `Clients` section (`app/src/components/Clients.tsx`) that loads logos from `app/public/images/clients-logos` (via `logos.json`, fetched at runtime). It renders only on the `/work` page (`WorkPage`), under the heading "Previous client engagements".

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
- Logos are rendered in a consistent rail height (60px). On screens 768px and wider they are grayscale and turn to color on hover (on devices that support hover); on narrower screens they show in color.
- Use transparent backgrounds for best results.
- Recommended dimensions: 200x60px (or maintain 3.33 aspect ratio).
