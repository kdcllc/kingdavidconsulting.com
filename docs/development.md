# Development guide (React + Vite app)

The `app/` folder holds the React frontend for King David Consulting LLC. It is built with Vite + TypeScript and configured as an installable Progressive Web App (PWA).

## Scripts

Run these commands from the `app/` folder (`cd app`), or from the repo root with `npm --prefix app run <script>`. Install dependencies first with `npm install` (or `npm --prefix app install`).

```bash
# Start dev server (http://localhost:5173)
npm run dev

# Build for production (tsc, vite build, then scripts/prerender.mjs and scripts/og-images.mjs)
npm run build

# Serve the built site (app/dist) locally on port 4173
npm run serve:dist

# Run checks against the built site
npm run verify:dist

# Lint
npm run lint

# Format with Prettier, or only check formatting
npm run format
npm run format:check

# Architecture rules (dependency-cruiser)
npm run arch

# Unused files, exports and dependencies (knip, app workspace; config in the root knip.json)
npm run deadcode

# Tests (vitest, watch mode)
npm test

# Tests, single run
npm test -- --run

# Tests with coverage
npm run test:coverage

# End-to-end tests (Playwright, local only; builds the site and the blog first; uses ports 4318 and 4319)
npm run e2e
```

CI runs the shared composite action `.github/actions/verify/action.yml` (the `build` job in `.github/workflows/ci.yml`, and again in `deploy.yml`). It sets up Node from `.nvmrc` (22) with `check-latest: true`, so it takes the newest 22 release (`app/package.json` `engines.node` is `^22.22.2 || ^24.15.0 || >=26`), then for `app/` runs `npm ci`, lint, `format:check`, `arch`, `deadcode` and `test:coverage`, and for `api/` the same plus `typecheck`, then builds `api/` (checking that `dist/mcp/main.js` exists), builds the app and runs `verify:dist`, and last for `blog/` runs lint, `format:check`, `arch`, `typecheck`, `test:coverage`, build and `verify:dist` (its `npm ci` runs before the `api/` checks). Pull requests also run a `dependency-review` job (fails on high severity) and a gitleaks secret scan.

## Code quality

- **Formatting:** Prettier, configured once in the root `.prettierrc.json` (semicolons, single quotes, print width 140, trailing commas) and skipping the paths in the root `.prettierignore`. The `format` and `format:check` scripts in `app/`, `api/` and `blog/` pass `--ignore-path ../.prettierignore`. The one-time reformat commit is listed in `.git-blame-ignore-revs`; to hide it in `git blame`, run `git config blame.ignoreRevsFile .git-blame-ignore-revs`.
- **TypeScript:** `api/tsconfig.json` enables `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`; `app/tsconfig.app.json` and `app/tsconfig.node.json` also enable `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- **API lint:** `api/eslint.config.js` uses the type-checked `recommendedTypeChecked` rules (`projectService`), with `no-floating-promises` and `no-misused-promises` as errors. `Date.now()` and `new Date()` are banned outside `src/index.ts`, `src/mcp/main.ts` and tests.
- **Architecture:** `app/.dependency-cruiser.cjs` enforces `no-circular` and `app-to-api-shared-only`; `api/.dependency-cruiser.cjs` enforces `no-circular`, `shared-not-to-lib`, `lib-sdk-types-only` and `not-to-unresolvable`; `blog/.dependency-cruiser.cjs` enforces `adr-0001-no-circular`, `adr-0001-blog-to-api-shared-only`, `adr-0001-blog-not-to-app` and `adr-0001-not-to-unresolvable`. Dead code is checked with knip, configured in one root `knip.json` (workspaces `.`, `app`, `api` and `blog`): `npm run deadcode` checks the app workspace from `app/`, and all workspaces from `api/`; the script-only root `package.json` runs the `api/` one.
- **Tests:** `app/vite.config.ts` defines two Vitest projects: `dom` (jsdom; `*.test.tsx` plus `src/site/generators.test.ts` and `src/site/site.test.ts`), which loads `src/test/setup.ts`, and `node` (the other `*.test.ts`), which sets `restoreMocks` and `unstubGlobals` instead. `test:coverage` enforces thresholds (statements/branches/functions/lines): 94/84/95/95 in `app/`, 92/84/93/94 in `api/` (`api/vitest.config.ts`).
- **End-to-end:** `app/playwright.config.ts` runs the specs in `app/e2e/` (declared as a test location in `design/layout.txt`) against the built site, on desktop and Pixel 7. The run builds the site and the blog itself (so install `blog/` dependencies first), serves the site on port 4318 and the blog on port 4319 with `serve:dist`, and never reuses a running server. `analytics-beacon.spec.ts` checks the page-view beacon by mapping `kingdavidconsulting.com` and `tech.kingdavidconsulting.com` to those two local servers. `admin-waitlist.spec.ts` covers, with the API mocked, deleting a waitlist entry and the admin sign-in loop guard. `contact-attribution.spec.ts`, `hydration.spec.ts` and `seo-pages.spec.ts` cover contact-form attribution, hydration of the prerendered pages and the new pages without JavaScript. CI does not run them.

`npm run build` generates `sw.js`, the manifest, static HTML per route (`dist/<path>/index.html`), `dist/404.html`, `sitemap.xml`, per-page markdown (`/<path>.md`, home `/index.md`) and `llms-full.txt`, plus a share image per indexable route in `dist/images/og/` (`scripts/og-images.mjs`; `/` uses `og-default.png`).

`npm run verify:dist` also enforces page rules (one `<h1>`, internal links, OG images, single stylesheet) and JS budgets (105 KB gzip entry, 120 KB gzip entry plus modulepreloads); the full list is in [deployment.md](deployment.md#build-output).

`npm run serve:dist` serves folder indexes, 301-redirects a trailing slash and returns `404.html` with status 404. There is no API behind it: `/api` and `/api/*` get a plain-text 404 instead of the 404 page. It does not apply the routes/redirects in `staticwebapp.config.json`. It serves `app/dist` by default; `--dir <path>` serves another folder, for example `npm run serve:dist -- --dir ../blog/dist`. A `--dir` with no value (or followed by another option) prints a usage line and exits with status 1.

`npm run preview` (`vite preview`) does not serve the per-route prerendered HTML (it falls back to the home page), so use `npm run serve:dist` to check the built site.

## Code splitting

- Each public page is a lazy chunk. To add a page, register it in both `routeLoaders` and `routePageModules` in `app/src/routeModules.ts`, and add its `lazyWithPreload` constant and `<Route>` in `app/src/App.tsx`.
- `cssCodeSplit: false` (in `app/vite.config.ts`) builds a single stylesheet. The import order in `app/src/main.tsx` and `app/src/App.tsx` sets the cascade.
- Each prerendered page has a `modulepreload` link for its chunk, and links prefetch their chunk on hover, focus or touch. On navigation the current page stays on screen until the next chunk loads.
- If a chunk fails to load (for example after a new deploy), the app reloads once; if it still fails, it shows "This page did not load".

## PWA

- Installable on desktop and mobile (Add to Home Screen)
- The service worker precaches JS, CSS and images (not the per-route share images in `images/og/`), and caches images and Google Fonts at runtime with a CacheFirst strategy; it does not precache HTML and has no navigation fallback, so pages need the network (there is no offline page browsing)
- `registerType: 'autoUpdate'` in `app/vite.config.ts`, so a new service worker activates automatically; `app/src/main.tsx` also registers an `onNeedRefresh` handler that asks to reload

## Configuration

- PWA is configured in `app/vite.config.ts` using `vite-plugin-pwa`.
- Icons are in `app/public/images/logos/` (`icon192x192.png`, `icon512x512.png`).
- Key meta tags (theme color, Apple status bar) are in `app/index.html`.
- Contact is a form (`app/src/components/ContactForm.tsx`) that posts JSON to `POST /api/contact`, served by the managed function `contact` in `api/`. Before sending, the form fetches a quick-check question from `GET /api/challenge` (function `challenge`) and posts `challengeToken` and `challengeAnswer` with the message. The shared contract (topics, limits, honeypot field, validation, and the challenge endpoint and fields) lives in `api/src/shared/contract.ts` and is re-exported to the app by `app/src/site/contactContract.ts`. JavaScript is required to send: without it the prerendered submit button is disabled, and a form-encoded POST without a challenge token is redirected to `/contact/error` (`/contact/thank-you` only for the silent fake success on honeypot or spam hits).

## Analytics

- Microsoft Clarity is initialized in `app/src/main.tsx`, only on the main site's production hosts and never on `/admin` (`shouldTrack` in `app/src/site/routes.ts`). Replace the site ID if needed.
- On every host, but not on `/admin`: `main.tsx` records first-touch attribution (UTM values, external referrer, landing path) in sessionStorage (`kdc_attribution`, `app/src/utils/attribution.ts`) for the contact form. Where Clarity runs, it also sets the Clarity tags `utm_source` and `utm_campaign`.
- `PageViewTracker` (`app/src/site/pageView.ts`, mounted in `main.tsx`) sends a cookieless page-view beacon to `POST /api/hit` on the first load and on each in-app path change. It sends only on the production hosts, and skips `/admin`, automated browsers and unknown paths. The results are on the Analytics tab of `/admin`.
- The blog's `/b.js` (`blog/src/beacon.ts`) starts its own Clarity project, `ukfbb7ttam`, only when the hostname is `tech.kingdavidconsulting.com` and the browser is not automated, so localhost and preview hosts record no sessions.
- Locations need `api/data/geoip-city.bin.gz` (gitignored); without it they are blank. To build it locally, run `npm --prefix api run build`, then `node api/scripts/update-geoip.mjs` (downloads DB-IP City Lite).
- Article titles and read times on the Analytics tab come from `api/data/blog-posts.json`, which Deploy creates. Locally, after `npm --prefix blog run build`, copy `blog/dist/search-index.json` to `api/data/blog-posts.json`. Without the file the API logs it and uses an empty list.

## Blog

The tech blog (`https://tech.kingdavidconsulting.com`) is a separate static generator in `blog/`, with no React. Install with `npm --prefix blog ci`, build with `npm --prefix blog run build` and check the output with `npm --prefix blog run verify:dist`. Authoring rules and preview are in [blog/README.md](../blog/README.md); deployment and owner steps are in the [blog self-hosting runbook](blog-self-hosting.md).

## Environment

- Frontend env vars must start with `VITE_`. See the root [README](../README.md) for details.
- The contact API reads its settings from app settings, not `VITE_` variables. Locally, copy `api/local.settings.example.json` to `api/local.settings.json` (gitignored) and fill in the values (`ACS_CONNECTION_STRING`, `STORAGE_CONNECTION_STRING`, `MAIL_FROM`, `CONTACT_TO`, `IP_HASH_SALT`, `CHALLENGE_SECRET`; the example file has `"CHALLENGE_SECRET": "<random-secret>"`). Install the API with `npm --prefix api ci`. The API scripts are `build`, `test`, `test:coverage`, `typecheck`, `lint` (ESLint), `format`, `format:check`, `arch`, `deadcode` and `start`; `npm --prefix api start` runs only the API with Azure Functions Core Tools (`func start`).
- The Vite dev server is allowed to read `api/src/shared` (`server.fs.allow` in `app/vite.config.ts`).
- Production app settings, the Infrastructure workflow and owner setup are in [deployment.md](deployment.md) and [contact-setup.md](contact-setup.md).

## Run the site and API together

1. Install Azure Functions Core Tools v4: `npm i -g azure-functions-core-tools@4`, or the package for your OS.
2. Build the API: `npm --prefix api ci && npm --prefix api run build`.
3. Start the Vite dev server: `npm --prefix app run dev` (`http://localhost:5173`).
4. From the repository root: `npx @azure/static-web-apps-cli start`.

`swa-cli.config.json` sets `appLocation` to `app`, `apiLocation` to `api`, `outputLocation` to `dist`, `appBuildCommand` to `npm run build`, and `appDevserverUrl` to `http://localhost:5173`. It has no dev server start command, so the SWA CLI proxies the Vite server you started, runs the API with Core Tools, and serves both on `http://localhost:4280`.

## Clients Logos

To display client logos consistently, the site includes a `Clients` section (`app/src/components/Clients.tsx`) that shows the static list in `app/src/content/clientLogos.ts` (rendered at build time, not fetched at runtime), with image files in `app/public/images/clients-logos`. It renders only on the `/work` page (`WorkPage`), under the heading "Previous client engagements".

### Add or Update Logos

1. Add logo files (webp format recommended) to `app/public/images/clients-logos`
2. Add an entry to `app/src/content/clientLogos.ts` (`name`, `alt`, `src`, `width`, `height`)
3. Add the same entry, in the same order, to `app/public/images/clients-logos/logos.json` (`app/src/content/clientLogos.test.ts` fails if the two differ):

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

- On devices that support hover and have screens 768px and wider, logos are grayscale and turn to color on hover; otherwise they show in color.
- Use transparent backgrounds for best results.
- Recommended dimensions: 200x60px (or maintain 3.33 aspect ratio).
