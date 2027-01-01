# King David Consulting LLC Website

Modern AI & Software Consulting website built with **React**, **TypeScript**, and **Vite**, deployed on **Azure Static Web Apps** using **Azure Developer CLI** and **Bicep** infrastructure as code.

This app is a Progressive Web App (PWA) that is installable via `vite-plugin-pwa`. The service worker precaches JS, CSS, and images (not the share images) but not HTML, so pages need the network; there is no offline page browsing.

## 🚀 Tech Stack

- **Frontend**: React 19 + TypeScript + Vite
- **Contact**: contact form on `/contact` posting to `POST /api/contact` (after fetching a quick-check question from `GET /api/challenge`), a TypeScript Azure Functions API in `api/` (Static Web Apps managed Functions) that sends mail through Azure Communication Services Email; the site publishes no email address, so the form is the only contact channel. The form also sends first-touch attribution when there is any (`utm_*` values, external referrer, landing path), and the email shows it
- **Pages**: 19 routes: home, services, pricing, work, about, contact, six service pages (Azure migration and modernization, Microsoft Copilot consulting, AI agent development on Azure, .NET modernization, ministries, Azure cost optimization) and `/ai-strategy-roadmap`, a free self-assessment (five readiness stages, five value drivers, self-check, FAQ), `/agent-kit` (Agent Kit offers and waitlist, see [docs/waitlist.md](docs/waitlist.md)), `/forward-deployed-engineer`, `/fde-vs-staff-augmentation`, `/sample-deliverables`, `/for-microsoft-partners` and `/privacy`. The old `/case-studies`, `/projects` and `/clients` URLs 301 to `/work`
- **Analytics**: Microsoft Clarity, plus our own cookieless page-view counts for the site and the blog, shown in the admin's Analytics tab. The blog uses its own Clarity project
- **Blog**: `https://tech.kingdavidconsulting.com`, a static generator in `blog/` with its own Static Web App (see [docs/blog-self-hosting.md](docs/blog-self-hosting.md))
- **Hosting**: Azure Static Web Apps
- **Infrastructure**: Bicep + Azure Developer CLI (Static Web App, a second Free Static Web App for the blog, Azure Communication Services Email, Storage)
- **CI/CD**: GitHub Actions
- **Styling**: CSS3 with custom properties
- **PWA**: Installable app manifest; asset precaching via Workbox (not the share images; no offline page browsing)

## 📁 Project Structure

```text
kingdavidconsulting.com/
├── app/                        # React frontend
│   ├── scripts/                # prerender.mjs, serve-dist.mjs, verify-dist.mjs, indexnow.mjs, prerender-lib.mjs, og-images.mjs
│   ├── e2e/                    # Playwright tests (local only)
│   ├── src/
│   │   ├── components/         # React components
│   │   │   ├── Navbar.tsx
│   │   │   ├── Hero.tsx
│   │   │   ├── Services.tsx
│   │   │   ├── Offers.tsx      # Offer cards (data from content/offers.ts)
│   │   │   ├── OssProof.tsx    # Open-source proof (data from content/proof.ts)
│   │   │   ├── ProofStrip.tsx, Outcomes.tsx, Handover.tsx, MinistriesBand.tsx
│   │   │   ├── Clients.tsx     # Previous client engagements (logos, rendered on /work)
│   │   │   ├── About.tsx
│   │   │   ├── Contact.tsx
│   │   │   ├── ContactForm.tsx
│   │   │   ├── WaitlistForm.tsx
│   │   │   ├── EngagementWalkthrough.tsx, RelatedPosts.tsx
│   │   │   └── Footer.tsx
│   │   ├── pages/             # One module per route (HomePage, ServicesPage, PricingPage, WorkPage, AboutPage, ContactPage, ContactStatusPage, AIStrategyRoadmapPage, AgentKitPage, PrivacyPage, ForwardDeployedEngineerPage, FdeVsStaffAugmentationPage, SampleDeliverablesPage, ForMicrosoftPartnersPage, service pages); PageComponents.tsx and NewPages.css are shared
│   │   ├── content/           # offers.ts (prices, terms), proof.ts, faqs.ts, roadmap.ts, agentKit.ts, privacy.ts, company.ts, blogPosts.ts, deliverables.ts, engagements.ts, fde.ts, partners.ts, openSource.ts
│   │   ├── admin/             # Private outreach admin at /admin (see docs/outreach-admin.md)
│   │   ├── site/              # Route registry (SEO metadata), head, JSON-LD, sitemap, markdown
│   │   ├── App.tsx            # Main app component
│   │   ├── routeModules.ts    # One lazy chunk per public page, preload and reload recovery
│   │   ├── App.css            # Component styles
│   │   ├── main.tsx           # Entry point
│   │   └── index.css          # Global reset
│   ├── public/
│   │   └── images/            # Static assets & logos
│   ├── index.html
│   ├── vite.config.ts
│   ├── playwright.config.ts
│   └── package.json
├── api/                        # Azure Functions (TypeScript, v4): /api/contact, /api/challenge, /api/waitlist, /api/hit and the private /api/outreach/*
│   ├── scripts/                # update-geoip.mjs (builds the gitignored data/geoip-city.bin.gz at deploy)
│   ├── src/                    # index.ts, lib/ (lib/outreach/ admin API, lib/waitlist/, lib/oauth/ connector sign-in, lib/analytics/ page views, lib/github/ GitHub App access), mcp/ (Claude lead connector and blog tools), shared/ (includes waitlist.ts, analytics.ts)
│   ├── local.settings.example.json
│   └── package.json
├── blog/                       # Tech blog static generator (see blog/README.md)
│   ├── content/                # posts/, pages/ and images/
│   ├── src/, scripts/          # Generator, page-view beacon, build and verify scripts
│   └── package.json
├── infra/                      # Bicep infrastructure
│   ├── main.bicep             # Resource group-scoped deployment
│   ├── main.json              # Compiled ARM template of main.bicep (generated; do not hand-edit)
│   ├── mcp-connector.bicep    # Claude lead connector Function App, which also publishes blog posts (deployed by the Deploy workflow)
│   └── abbreviations.json     # Resource naming conventions
├── connector/                  # host.json and package.json for the lead connector's Function App package
├── docs/                       # Project documentation
│   ├── README.md               # Index of the docs
│   ├── deployment.md
│   ├── development.md
│   ├── contact-setup.md
│   ├── waitlist.md
│   ├── outreach-admin.md
│   ├── blog-and-attribution.md
│   ├── blog-self-hosting.md
│   └── image-prompts.md
├── .github/
│   ├── CODEOWNERS
│   ├── dependabot.yml
│   ├── actions/
│   │   └── verify/action.yml   # Shared verification used by CI and Deploy
│   └── workflows/
│       ├── ci.yml
│       ├── deploy.yml
│       └── infra.yml
├── SECURITY.md
├── .gitleaks.toml
├── .nvmrc                      # Node version for CI
├── knip.json                   # Dead-code config (workspaces ., app, api, blog)
├── package.json                # Root, `deadcode` script only
├── .prettierrc.json, .prettierignore   # Prettier config (app/, api/ and blog/)
├── .git-blame-ignore-revs      # Prettier reformat commit, skipped by git blame
├── azure.yaml                  # Azure Developer CLI config
├── staticwebapp.config.json
└── swa-cli.config.json
```

## 📚 Documentation

- [docs/development.md](./docs/development.md) - app scripts, tests, PWA, configuration, client logos
- [docs/deployment.md](./docs/deployment.md) - infrastructure, GitHub Actions deployment, post-deploy checks
- [docs/contact-setup.md](./docs/contact-setup.md) - owner one-time setup for the contact form (OIDC, secrets, Infrastructure workflow, DNS, domain verification)
- [docs/waitlist.md](./docs/waitlist.md) - Agent Kit waitlist: scoring, sign-up API, emails, admin review, app settings
- [docs/blog-and-attribution.md](./docs/blog-and-attribution.md) - blog cross-links and UTM attribution
- [docs/blog-self-hosting.md](./docs/blog-self-hosting.md) - owner runbook for the self-hosted blog: infrastructure, GitHub App, domain cutover, writing posts, rollback
- [docs/README.md](./docs/README.md) - index of the docs folder

## 🚀 Basic Contribution

To contribute to this repo:

```bash
cd app && npm install     # install dependencies
npm run dev              # start dev server (http://localhost:5173)
git switch -c my-change   # work on a branch, never directly on master
git add . && git commit -m "your message"
git push -u origin my-change
gh pr create --base master --fill   # open a pull request to master
```

Contributions go through a branch and a pull request to `master`. The site deploys to production through the `Deploy` workflow when the PR merges (a push to `master` or `main`), or by `workflow_dispatch`. Pull requests run the `CI` workflow.

---

## 🛠️ Quick Start - Local Development

### Prerequisites

- Node.js `^22.22.2 || ^24.15.0 || >=26` (the `engines.node` field in `app/package.json`) and npm. CI reads the Node version from `.nvmrc` (currently 22) and takes the newest matching release (`check-latest`)
- Azure CLI
- Azure Developer CLI (`azd`)

### 1. Install Dependencies

```bash
npm --prefix app install   # or: cd app && npm install
npm --prefix api install   # or: cd api && npm install (contact API)
npm --prefix blog install  # or: cd blog && npm install (blog)
```

**Note:** `app/`, `api/` and `blog/` each have their own `package.json` and are installed separately. The root `package.json` only holds a `deadcode` script.

### 2. Start Development Server

```bash
npm --prefix app run dev   # or: cd app && npm run dev
```

This will:

- Start Vite dev server on <http://localhost:5173>
- Enable PWA in dev (service worker runs in module mode)

### 3. Build & Preview the Built Site

```bash
# Build production assets (type-check, vite build, prerender, share images)
cd app && npm run build

# Serve the built site (app/dist) locally on port 4173
cd app && npm run serve:dist

# Run built-site checks
cd app && npm run verify:dist
```

`npm run preview` (`vite preview`) does not serve the per-route prerendered HTML (it falls back to the home page), so use `npm run serve:dist` to preview the built site. `serve:dist` serves folder indexes, answers a trailing slash with a 301, and returns `404.html` with status 404 (`/api` and `/api/*` get a plain-text 404 instead); it does not apply the routes and redirects from `staticwebapp.config.json`.

In Chrome DevTools → Application → Service Workers:

- The service worker logs "App ready to work offline" in the console; this is the service worker's console message, not offline page browsing (pages need the network)
- `registerType` is `autoUpdate` in `vite.config.ts`; `src/main.tsx` also registers an `onNeedRefresh` handler that asks to reload

### SEO and AI Discovery

- `npm run build` runs `tsc -b && vite build && node scripts/prerender.mjs && node scripts/og-images.mjs`, producing static HTML per route (`dist/<path>/index.html`), `dist/404.html`, the noindex admin shell `dist/admin/index.html` (not in the sitemap, llms files or markdown), `sitemap.xml`, per-page markdown (`/<path>.md`, home `/index.md`), `llms-full.txt`, and a 1200x630 share image per indexable route in `dist/images/og/` (the home and noindex pages use `images/og-default.png`). Each public page is its own lazy-loaded chunk, preloaded by its prerendered HTML.
- The route registry (`app/src/site/routes.ts`) is the single source of SEO metadata; one `RouteHead` keeps the head in sync on client navigation. Every page carries `og:image:alt`/`twitter:image:alt`; indexable pages add robots `max-snippet`/`max-image-preview`/`max-video-preview` directives, and noindex pages keep `noindex, follow`.
- Every indexable page has linked JSON-LD (`app/src/site/jsonLd.ts`): the Organization (`@id` `https://kingdavidconsulting.com/#organization`, `sameAs` GitHub, sales contact point), WebSite and WebPage nodes, plus Service, FAQ and breadcrumb nodes where they apply, an OfferCatalog on `/pricing` priced from `app/src/content/offers.ts`, and `SoftwareSourceCode` nodes for the open-source repositories on `/work` (the skills repository also on `/agent-kit`). The Organization node also sets `areaServed` and `knowsAbout`.
- `app/src/site/contentDates.ts` holds each indexable page's content date and markdown hash; the date feeds the sitemap `<lastmod>` and JSON-LD `dateModified`. When page text changes, `contentDates.test.ts` fails and prints the new hash: set `updated` to the change date and paste the hash into `sha256`.
- `app/public/robots.txt` allows all crawlers, search/answer and training included (`*` and 16 named bots), disallows `/admin` and `/api/`, and sets `Content-Signal: search=yes, ai-input=yes, ai-train=yes`; `app/public/llms.txt` lists every page's markdown.
- `staticwebapp.config.json` sends a `rel="canonical"` `Link` header pointing at the HTML page with each page's markdown, and `X-Robots-Tag: noindex` on `/llms-full.txt`, `/info.md`, `/info.txt`, `/info.json`, `/site.json` and `/sitemap.json`, and on the `/sitemap` and `/info` rewrite aliases.
- After a production deploy, the `Deploy` workflow runs `app/scripts/indexnow.mjs` to submit the sitemap URLs to IndexNow (public key: `app/public/indexnow-key.txt`). The script first waits until the live `/sitemap.xml` matches the built one, then checks the key file once. It is best effort and never fails the deploy; `--dry-run` prints the payload from a built `app/dist` without any network call.

### Individual Commands

```bash
# Frontend (Vite dev server)
cd app && npm run dev

# Build frontend for production
cd app && npm run build
```

### Validation

1. **Run linting and type checks** to catch issues early

   ```bash
   cd app && npm run lint
   cd app && npm run format:check  # Prettier
   cd app && npm run arch          # dependency-cruiser rules
   cd app && npm run deadcode      # knip, app workspace (config in root knip.json)
   cd app && npm run build  # TypeScript via tsc -b
   ```

2. **Run the tests**

   ```bash
   cd app && npm test              # vitest, watch mode
   cd app && npm test -- --run     # single run
   cd app && npm run test:coverage # with coverage
   npm --prefix app run e2e        # Playwright, local only; builds the site and blog first
   ```

   `api/` has the same `format:check`, `arch` and `deadcode` scripts; its `deadcode` checks the whole repository (`app/`, `api/` and `blog/`, so install all three first), and the root `npm run deadcode` runs it. The `CI` workflow runs the shared `Verify` composite action (`.github/actions/verify/action.yml`, also used by `Deploy`): for `app/` and `api/` it runs `npm ci`, lint, `format:check`, `arch`, `deadcode` and `test:coverage` (which enforces coverage thresholds), plus the `api/` typecheck and build, the app build and `verify:dist`. For `blog/` it runs `npm ci`, lint, `format:check`, `arch`, `typecheck`, `test:coverage`, `build` and `verify:dist`. On pull requests it also runs a `dependency-review` job and a gitleaks secret scan.

3. **Start the dev server** and verify locally

   ```bash
   cd app && npm run dev
   ```

## ☁️ Azure Deployment with Azure Developer CLI

> **Note**: Azure Static Web Apps requires specific regions. Use `eastus2`, `westus2`, `centralus`, `westeurope`, or `eastasia`.

### Initial Setup

```bash
# Install Azure Developer CLI
curl -fsSL https://aka.ms/install-azd.sh | bash

# Login to Azure
azd auth login

# Initialize project (first time only)
azd init
```

Production is the Static Web App `swa-kdcllc-prod` in resource group `rg-kdcllc-prod` (azd environment `kdcllc-prod`); the names in Method 1 below are examples only.

### Deploy

The primary path is GitHub Actions, not `azd`:

- **Site and API**: merge to `master`. The `Deploy` workflow builds and ships the site and the API, and the blog to its own Static Web App (see [Method 2](#method-2-github-actions-automatic)).
- **Infrastructure**: run the `Infrastructure` workflow (see [Contact form](#-contact-form)), or `azd provision`.

`azd provision` and `azd up` read `infra/main.parameters.json`, which maps `environmentName` to `${AZURE_ENV_NAME}`, `location` to `${AZURE_LOCATION}` and `linkEmailDomain` to `${AZURE_LINK_EMAIL_DOMAIN=true}`, so a verified email domain stays linked by default. On a brand-new environment the domain is not verified yet: run `azd env set AZURE_LINK_EMAIL_DOMAIN false` before the first provision, then set it back to `true` after the domain is verified.

`azd up` (provision, then deploy the frontend) is a secondary option:

```bash
azd up
```

> **Warnings**
>
> - `azd deploy` and `azd up` deploy only the `web` service (see `azure.yaml`); they do not ship the API. The `Deploy` workflow does.
> - `azd provision` does not set the Static Web App application settings; the `Infrastructure` workflow does.
> - The `Microsoft.Communication` resource provider must be registered on the subscription (a Contributor role on the resource group cannot register it).
> - `infra/main.bicep` references the Static Web App as an `existing` resource and never redeploys it, so the Static Web App must already exist before `azd provision`, `azd up` or the `Infrastructure` workflow runs.

### Manage Environments

```bash
# Create new environment
azd env new <environment-name>

# Switch environments
azd env select <environment-name>

# View environment values
azd env get-values

# Set specific values (use eastus2 for Static Web Apps support)
azd env set AZURE_LOCATION eastus2
```

### Infrastructure Only

```bash
# Provision infrastructure without deploying code
azd provision

# Deploy the frontend only (does not ship the API; infrastructure must exist)
azd deploy
```

## 🔧 Manual Azure Setup (Alternative)

### Method 1: Azure Portal

1. **Create Resource Group**

   ```bash
   az group create --name rg-kingdavidconsulting --location eastus2
   ```

2. **Deploy Bicep Template** (this also provisions ACS Email, the Communication Service, a Storage account and the blog's Free Static Web App; the template's `linkEmailDomain` defaults to `false`, so a manual deploy without `linkEmailDomain=true` unlinks a verified domain. Prefer the `Infrastructure` workflow, see [Contact form](#-contact-form))

   ```bash
   az deployment group create \
     --resource-group rg-kingdavidconsulting \
     --template-file infra/main.bicep \
     --parameters environmentName=prod location=eastus2
   ```

3. **Get Deployment Token**

   ```bash
   az staticwebapp secrets list \
     --name swa-prod \
     --resource-group rg-kingdavidconsulting
   ```

4. **Add GitHub Secret**
   - Go to GitHub repo → Settings → Secrets and variables → Actions
   - Add `AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN` with the deployment token

### Method 2: GitHub Actions (Automatic)

Merging a pull request to `master` (a push to `master` or `main`) triggers automatic deployment; the `Deploy` workflow can also be run manually (`workflow_dispatch`). Make the change on a branch and open a PR:

```bash
git switch -c update-website
git add .
git commit -m "Update website"
git push -u origin update-website
gh pr create --base master --fill
```

## 📞 Contact form

`/contact` renders a form with name, email, company (optional), topic, message, a "Quick check" numeric field (a small arithmetic question), and a hidden honeypot field `kdc_hp`. `/contact?topic=<id>` preselects one of 9 topics; CTAs across the site link to it. With JavaScript, the form fetches the quick-check question from `GET /api/challenge` after it mounts (submit stays disabled until it loads, with a "Try again" button if it fails), then posts JSON to `POST /api/contact` and shows an inline success, field-error, rate-limited, or error state ("Your message was not sent. Please try again in a few minutes."; there is no email fallback). JavaScript is required to send: the prerendered submit button is disabled without it (with a `<noscript>` notice), and a form-encoded POST without a challenge token is answered with a 303 to `/contact/error` (`/contact/thank-you` only for the silent fake success on honeypot or spam hits). Both pages are prerendered, noindex, and excluded from the sitemap and `llms.txt`.

The API lives in `api/` (TypeScript, Azure Functions v4, Node 22 through `platform.apiRuntime: node:22` in `staticwebapp.config.json`) and runs as Static Web Apps managed functions: `contact` and `challenge` for the public contact form, plus the private outreach admin functions under `/api/outreach/*` and the public `/api/unsubscribe` page for proposal emails (described in [docs/outreach-admin.md](docs/outreach-admin.md)). The public `waitlist` function (`POST /api/waitlist`) stores Agent Kit sign-ups in the Table Storage table `waitlist` (see [docs/waitlist.md](docs/waitlist.md)). `GET /api/challenge` (anonymous, `Cache-Control: no-store`) returns `{ question, token }`: a question like "What is A plus|minus B?" (answers 0-18) and an HMAC-SHA256-signed, single-use token. The `POST /api/contact` JSON body must also carry `challengeToken` and `challengeAnswer`; the shared contract `api/src/shared/contract.ts` defines the endpoint, field names and limits. Responses are `200` ok, `400` invalid (with field errors; challenge failures use `fields.challenge` of `required`, `invalid` or `expired`), `413`, `429` rate_limited (the IP is over its limit, or ACS Email throttled the send), and `500` server. A filled honeypot gets a silent `200` and no email, and so do spam content heuristics (more than 2 links in the message, a link in name or company, or HTML/BBCode markup). Challenge tokens are single-use (stored in the Table Storage table `challengenonces`; a store error fails open). Each IP is limited to 5 requests per hour (the IP is hashed with `IP_HASH_SALT` and counted in the Table Storage table `ratelimits`; the limiter fails open on table errors). Logs carry no personal data: a rejection logs only `contact: rejected <reason>`. Mail is sent through ACS Email from `MAIL_FROM` (`DoNotReply@kingdavidconsulting.com`) to `CONTACT_TO` (`info@kingdavidconsulting.com`), with the visitor as Reply-To; there is no auto-reply. After a successful send, the inquiry is also recorded in the outreach admin (see [docs/outreach-admin.md](docs/outreach-admin.md)): a note activity "Contact form (<topic>): <message>" (at most 2000 characters) is added to the lead with the sender's email, or to a new lead with source `contact form` and status `new`. When the message carries `utm_*` values, the source is `contact form · <source / medium / campaign (content, term)>` (cut to 120 characters) and the note ends with `[via ...]` (the message is shortened, not the suffix). Messages with the privacy topic are not recorded. Recording waits at most 2000 ms, and a failure is only logged and never changes the response.

### Static Web App app settings

The API reads these Static Web App application settings (runtime, not build-time): `ACS_CONNECTION_STRING`, `STORAGE_CONNECTION_STRING`, `MAIL_FROM`, `CONTACT_TO`, `IP_HASH_SALT`, `CHALLENGE_SECRET`. A missing `CHALLENGE_SECRET` makes both `GET /api/challenge` and `POST /api/contact` return `500` `server` (a form-encoded contact POST gets a 303 to `/contact/error`); any other missing setting fails only `POST /api/contact`, except that a missing `STORAGE_CONNECTION_STRING`, `IP_HASH_SALT` or `CHALLENGE_SECRET` also makes `POST /api/waitlist` return `500`. `GET /api/challenge`, `POST /api/contact` and `POST /api/waitlist` log "missing app setting(s)". The admin waitlist routes need only `STORAGE_CONNECTION_STRING`. The `Infrastructure` workflow sets `ACS_CONNECTION_STRING`, `STORAGE_CONNECTION_STRING` and `MAIL_FROM` on every run, sets `CONTACT_TO` from the secret (keeping an existing value when the secret is empty), and generates `IP_HASH_SALT` and `CHALLENGE_SECRET` only once each (never overwritten). Proposal emails from the outreach admin also use `OUTREACH_MAIL_FROM`, `OUTREACH_SENDER_NAME`, `OUTREACH_REPLY_TO`, `OUTREACH_POSTAL_ADDRESS` and `UNSUBSCRIBE_SECRET`, which the same workflow sets from production secrets (see [docs/outreach-admin.md](docs/outreach-admin.md#proposal-emails)); without them only proposal emails are off. The Claude lead connector's sign-in (`/api/oauth/*`) uses `MCP_RESOURCE_URL`, which the Deploy workflow sets when it creates or updates the connector's Function App (see [docs/outreach-admin.md](docs/outreach-admin.md#claude-connector-add-leads-from-claude)).

### Owner setup (one time)

In order (details in [docs/contact-setup.md](./docs/contact-setup.md)):

1. Register the `Microsoft.Communication` resource provider on the subscription.
2. Create the OIDC app registration with a federated credential (this repo, environment `production`) and Contributor on the resource group.
3. Add the production environment secrets `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` and `CONTACT_TO`.
4. Merge the PR: the `Deploy` workflow ships the form and the API.
5. Run the `Infrastructure` workflow (manual, `master` only) with `resource_group` and `location` (the Static Web App region) and `link_email_domain` false.
6. Add the Domain, SPF, DKIM and DKIM2 DNS records from the job summary (merge the ACS SPF include into the existing Microsoft 365 SPF record).
7. Verify the domain (Azure portal or `az communication email domain initiate-verification`), then re-run `Infrastructure` with `link_email_domain` true; later runs keep it linked.

Until the domain is verified and linked, the form returns `server` and shows its error state. Until the `Infrastructure` workflow has created `CHALLENGE_SECRET` (it must run after the merge), `GET /api/challenge` fails and the form shows "We could not load the quick check." with a "Try again" button; submit stays disabled, so nothing can be sent.

### Local development

Copy `api/local.settings.example.json` to the gitignored `api/local.settings.json` and fill in the values. Then, with Azure Functions Core Tools v4 installed (`npm i -g azure-functions-core-tools@4`):

```bash
npm --prefix api ci && npm --prefix api run build
npm --prefix app run dev                 # Vite on http://localhost:5173
npx @azure/static-web-apps-cli start     # from the repo root; site and API on http://localhost:4280
```

`swa-cli.config.json` sets `appLocation` `app`, `apiLocation` `api` and `appDevserverUrl` `http://localhost:5173`. `npm --prefix api start` runs `func start` for the API alone. The API scripts are `build`, `test`, `test:coverage`, `typecheck`, `lint`, `format`, `format:check`, `arch`, `deadcode` and `start` in `api/package.json`. See [docs/development.md](./docs/development.md#run-the-site-and-api-together).

The earlier form backend (Azure Functions, Table Storage, Microsoft Graph, Application Insights) was removed. The live Azure, Entra, and GitHub leftovers were removed on 2026-12-05.

## 🎨 Customization

### Colors & Branding

Edit CSS variables in [app/src/App.css](app/src/App.css):

```css
:root {
  --primary-color: #3c2f2a; /* Deep brown */
  --secondary-color: #6e5b51; /* Lighter brown */
  --accent-color: #c7a66a; /* Warm gold */
  --bg-light: #fbf1d7; /* Cream background */
}
```

### Content Updates

- **Hero Section**: [app/src/components/Hero.tsx](app/src/components/Hero.tsx)
- **Services**: [app/src/components/Services.tsx](app/src/components/Services.tsx)
- **Offers, prices and engagement terms**: [app/src/content/offers.ts](app/src/content/offers.ts) (single source; do not hard-code prices elsewhere)
- **Proof**: [app/src/content/proof.ts](app/src/content/proof.ts), [app/src/pages/WorkPage.tsx](app/src/pages/WorkPage.tsx) and [app/src/components/Clients.tsx](app/src/components/Clients.tsx)
- **Page copy**: the modules in [app/src/pages/](app/src/pages/)
- **About**: [app/src/components/About.tsx](app/src/components/About.tsx)
- **Contact form**: [app/src/components/ContactForm.tsx](app/src/components/ContactForm.tsx) and the API in [api/](api/)

### Logos & Images

Place files in `app/public/images/`:

- `logos/site-logo-small.png` - Navbar & footer
- `logos/site-logo-large.png` - Hero section
- `logos/icon*.png` - Favicons
- `logos/icon192x192.png`, `logos/icon512x512.png` - PWA install icons
- `jerusalem-bg.webp` - Hero background

## 🔐 Security & Configuration

### GitHub Secrets Required

- `AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN` - Deployment token
- `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` - OIDC sign-in for the `Infrastructure` workflow (`production` environment)
- `CONTACT_TO` - inbox for contact messages, `info@kingdavidconsulting.com` (`production` environment secret)

To report a vulnerability, see [SECURITY.md](./SECURITY.md).

## 📈 Monitoring & Analytics

Site analytics use Microsoft Clarity, which is started only on the production hosts and never on the private `/admin` page. It is tagged with `utm_source` and `utm_campaign` when the visit has them.

The site and the blog also count page views without cookies: a beacon posts to `POST /api/hit`, and the API stores the hits and daily totals in Azure Table Storage. The IP address is not stored, the visitor code changes daily, and individual hit records are deleted after 90 days. The main site skips `/admin`, automated browsers and unknown paths. Signed-in admins see the totals in the Analytics tab of `/admin`, with a world map, top countries and cities, a blog article table and AI assistant referrals. The all-time figure includes blog views imported from Hashnode (through 2026-12-31). Approximate location (country, region and city) comes from DB-IP's IP to City Lite database (CC BY 4.0), fetched at deploy.

The blog's beacon `/b.js` also starts its own Microsoft Clarity project (`ukfbb7ttam`), only on `tech.kingdavidconsulting.com` and not in automated browsers.

No Application Insights or Log Analytics resources are provisioned.

## 💰 Cost Estimate

- **Static Web App**: Standard SKU (kept by owner decision); the contact API runs as a managed function
- **Blog Static Web App**: Free SKU
- **Page views**: stored in Azure Table Storage

## 🐛 Troubleshooting

### Port Already in Use

```bash
# Kill process
lsof -ti:5173 | xargs kill -9
```

### File Watcher Limit (Linux)

```bash
# Increase inotify limits
sudo sysctl fs.inotify.max_user_watches=524288
sudo sysctl fs.inotify.max_user_instances=1024

# Make permanent
echo "fs.inotify.max_user_watches=524288" | sudo tee /etc/sysctl.d/99-inotify.conf
```

### Contact Form Shows an Error

1. A `500` `server` response means a required app setting is missing (`ACS_CONNECTION_STRING`, `STORAGE_CONNECTION_STRING`, `MAIL_FROM`, `CONTACT_TO`, `IP_HASH_SALT`, `CHALLENGE_SECRET`) or the `Infrastructure` workflow has not run yet; the API logs "missing app setting(s)". Until the email domain is verified and linked, the form also shows its error state.
   If the form instead shows "We could not load the quick check." with a "Try again" button and a disabled submit, `GET /api/challenge` is failing, for example because `CHALLENGE_SECRET` is missing: dispatch the `Infrastructure` workflow on `master`. "Your message was not sent..." appears only once the secret exists and a send then fails.
2. A `429` `rate_limited` response means the IP sent more than 5 requests in the current hour, or ACS Email throttled the send.
3. The site publishes no email address; the form is the only contact channel. When sending fails, it shows "Your message was not sent. Please try again in a few minutes."

## 🚀 Deployment Checklist

- [ ] Test locally with `npm --prefix app run dev`
- [ ] Update content and branding
- [ ] Set up `azd` environment
- [ ] Merge to `master` so the `Deploy` workflow ships the site and the API, then dispatch the `Infrastructure` workflow on `master` immediately (until it creates `CHALLENGE_SECRET`, both API endpoints return 500 and the form shows the quick-check failure); use the `Infrastructure` workflow or `azd provision` for infrastructure (see the warnings above)
- [ ] Verify PWA installability (browser install prompt)
- [ ] Custom domains: `kingdavidconsulting.com` and `www.kingdavidconsulting.com` are bound to `swa-kdcllc-prod`. `www` does not 301 to the apex until the owner selects `kingdavidconsulting.com` in Azure portal > Static Web App > Custom domains > **Set default** (see [docs/deployment.md](./docs/deployment.md#custom-domains))
- [ ] Submit the form on `/contact` and answer the quick check, confirm the success state and that the email arrives at `CONTACT_TO`
- [ ] Check the 301 redirects in `staticwebapp.config.json` (including `/azure-consulting-north-carolina`, the `/blog/*` routes, `/case-studies`, `/projects` and `/clients` plus their `.md` variants, which 301 to `/work` and `/work.md`, `/waitlist` and `/waitlist.md`, which 301 to `/agent-kit` and `/agent-kit.md`, and `/index`, which 301s to `/`), the 404 status and the trailing-slash 301 on the deployed site
- [ ] Open `/admin` signed out and confirm it sends you to Microsoft sign-in; signed in with the `admin` role, confirm the outreach list loads (see [docs/outreach-admin.md](docs/outreach-admin.md))
- [ ] Configure backup/retention policies

## 📚 Resources

- [Azure Developer CLI Docs](https://learn.microsoft.com/azure/developer/azure-developer-cli/)
- [Azure Static Web Apps Docs](https://docs.microsoft.com/azure/static-web-apps/)
- [Bicep Documentation](https://learn.microsoft.com/azure/azure-resource-manager/bicep/)
- [Vite Documentation](https://vitejs.dev/)
- [React Documentation](https://react.dev/)
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app/)

## 📝 License

MIT © King David Consulting LLC

---

Built with 💙 using Azure Developer CLI, React, and TypeScript.

## Permanent Redirects

- Edit `staticwebapp.config.json` (root only; the build copies it into `dist`).
- Add 301 redirect entries under `routes` for legacy URLs.

Example:

```json
{
  "route": "/blog/discovering-moses-session-2",
  "redirect": "https://moedim.dev/posts/discovering-moses-session-2/",
  "statusCode": 301
}
```

Tips:

- Use full destination URL (https) and include trailing slash when applicable.
- Add one object per legacy path you want to redirect.
- Check the 301 on the deployed site: neither the Vite dev server nor `npm run serve:dist` applies the Static Web Apps routes and redirects.
