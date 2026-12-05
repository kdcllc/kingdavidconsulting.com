# King David Consulting LLC Website

Modern AI & Software Consulting website built with **React**, **TypeScript**, and **Vite**, deployed on **Azure Static Web Apps** using **Azure Developer CLI** and **Bicep** infrastructure as code.

This app is a Progressive Web App (PWA) that is installable via `vite-plugin-pwa`. The service worker precaches JS, CSS, and images but not HTML, so pages need the network; there is no offline page browsing.

## 🚀 Tech Stack

- **Frontend**: React 19 + TypeScript + Vite
- **Contact**: Microsoft Bookings booking page (opens in a new tab) on `/contact`, plus email (no form, no backend)
- **Pages**: includes an `/ai-strategy-roadmap` page (five readiness stages, five value drivers, self-check, FAQ)
- **Analytics**: Microsoft Clarity
- **Hosting**: Azure Static Web Apps
- **Infrastructure**: Bicep + Azure Developer CLI
- **CI/CD**: GitHub Actions
- **Styling**: CSS3 with custom properties
- **PWA**: Installable app manifest; asset precaching via Workbox (no offline page browsing)

## 📁 Project Structure

```
kingdavidconsulting.com/
├── app/                        # React frontend
│   ├── scripts/                # prerender.mjs, serve-dist.mjs, verify-dist.mjs
│   ├── src/
│   │   ├── components/         # React components
│   │   │   ├── Navbar.tsx
│   │   │   ├── Hero.tsx
│   │   │   ├── Services.tsx
│   │   │   ├── Projects.tsx
│   │   │   ├── About.tsx
│   │   │   ├── Contact.tsx
│   │   │   └── Footer.tsx
│   │   ├── content/           # FAQ and roadmap content
│   │   ├── site/              # Route registry (SEO metadata), head, JSON-LD, sitemap, markdown
│   │   ├── App.tsx            # Main app component
│   │   ├── App.css            # Component styles
│   │   ├── main.tsx           # Entry point
│   │   └── index.css          # Global reset
│   ├── public/
│   │   └── images/            # Static assets & logos
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
├── infra/                      # Bicep infrastructure
│   ├── main.bicep             # Resource group-scoped deployment
│   ├── main.json              # Compiled ARM template of main.bicep (generated; do not hand-edit)
│   └── abbreviations.json     # Resource naming conventions
├── docs/                       # Project documentation
│   ├── README.md               # Index of the docs
│   ├── deployment.md
│   ├── development.md
│   ├── contact-backend-decommission.md
│   └── go-public-checklist.md
├── .github/
│   ├── CODEOWNERS
│   ├── dependabot.yml
│   └── workflows/
│       ├── ci.yml
│       └── deploy.yml
├── SECURITY.md
├── .gitleaks.toml
├── azure.yaml                  # Azure Developer CLI config
├── staticwebapp.config.json
└── swa-cli.config.json
```

## 📚 Documentation

- [docs/development.md](./docs/development.md) - app scripts, tests, PWA, configuration, client logos
- [docs/deployment.md](./docs/deployment.md) - infrastructure, GitHub Actions deployment, post-deploy checks
- [docs/contact-backend-decommission.md](./docs/contact-backend-decommission.md) - manual cleanup of the removed contact backend
- [docs/go-public-checklist.md](./docs/go-public-checklist.md) - the runbook used to publish the purged history as a new public repository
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

- Node.js 22.13+, 24.x or 26+ (22.13 or newer on the 22 line; odd 25.x is excluded by Vitest) and npm (the intersection of the engines of Vite 8, Vitest 5, ESLint 10, jsdom 29 and jest-dom 8; `app/package.json` has no `engines` field, and CI uses Node 22)
- Azure CLI
- Azure Developer CLI (`azd`)

### 1. Install Dependencies

```bash
npm --prefix app install   # or: cd app && npm install
```

**Note:** There is no root `package.json` — all dependencies are in `app/`.

### 2. Start Development Server

```bash
npm --prefix app run dev   # or: cd app && npm run dev
```

This will:

- Start Vite dev server on <http://localhost:5173>
- Enable PWA in dev (service worker runs in module mode)

### 3. Build & Preview the Built Site

```bash
# Build production assets (type-check, vite build, prerender)
cd app && npm run build

# Serve the built site (app/dist) locally on port 4173
cd app && npm run serve:dist

# Run built-site checks
cd app && npm run verify:dist
```

`npm run preview` (`vite preview`) does not serve the per-route prerendered HTML (it falls back to the home page), so use `npm run serve:dist` to preview the built site. `serve:dist` serves folder indexes, answers a trailing slash with a 301, and returns `404.html` with status 404; it does not apply the routes and redirects from `staticwebapp.config.json`.

In Chrome DevTools → Application → Service Workers:

- The service worker logs "App ready to work offline" in the console; this is the service worker's console message, not offline page browsing (pages need the network)
- `registerType` is `autoUpdate` in `vite.config.ts`; `src/main.tsx` also registers an `onNeedRefresh` handler that asks to reload

### SEO and AI Discovery

- `npm run build` runs `tsc -b && vite build && node scripts/prerender.mjs`, producing static HTML per route (`dist/<path>/index.html`), `dist/404.html`, `sitemap.xml`, per-page markdown (`/<path>.md`, home `/index.md`), and `llms-full.txt`.
- The route registry (`app/src/site/routes.ts`) is the single source of SEO metadata; one `RouteHead` keeps the head in sync on client navigation, and each route has JSON-LD.
- `app/public/robots.txt` allows all search/answer and training crawlers (16 named bots); `app/public/llms.txt` lists every page's markdown.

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
   cd app && npm run build  # TypeScript via tsc -b
   ```

2. **Run the tests**
   ```bash
   cd app && npm test              # vitest, watch mode
   cd app && npm test -- --run     # single run
   cd app && npm run test:coverage # with coverage
   ```
   The `CI` workflow runs lint, tests, build and `verify:dist`, plus a gitleaks secret scan, on pull requests.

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

### Deploy Infrastructure & Application

```bash
# Provision Azure resources and deploy
azd up

# This will:
# 1. Use the Azure resource group for the resource group-scoped Bicep template
# 2. Deploy Bicep infrastructure (Static Web App)
# 3. Build the React app
# 4. Deploy to Azure Static Web Apps
```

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

# Deploy code only (infrastructure must exist)
azd deploy
```

## 🔧 Manual Azure Setup (Alternative)

### Method 1: Azure Portal

1. **Create Resource Group**

   ```bash
   az group create --name rg-kingdavidconsulting --location eastus2
   ```

2. **Deploy Bicep Template**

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

Merging a pull request to `master` (a push to `master` or `main`, or a manual `workflow_dispatch` run) triggers automatic deployment. Make the change on a branch and open a PR:

```bash
git switch -c update-website
git add .
git commit -m "Update website"
git push -u origin update-website
gh pr create --base master --fill
```

## 📞 Contact (Microsoft Bookings)

Contact is a Microsoft Bookings link on `/contact`: the "Open booking page" button opens the booking page in a new tab, alongside email `inquiries@kingdavidconsulting.com`. Other pages show a compact booking panel. There is no contact form, no `/api/contact` endpoint, and no `/contact/thank-you` page.

The earlier form backend (Azure Functions, Table Storage, Microsoft Graph, Application Insights) was removed. Manual cleanup of the live Azure, Entra, and GitHub leftovers is described in [docs/contact-backend-decommission.md](./docs/contact-backend-decommission.md).

### Bookings URL

`VITE_BOOKINGS_URL` is optional and is read at **build time** (`import.meta.env`, see `app/src/site/contact.ts`). The default is `https://bookings.cloud.microsoft/bookwithme/user/3adc73b7d73b4d5a9feb5af8cdb2d680@kingdavidconsulting.com/meetingtype/SVRwCe7HMUGxuT6WGxi68g2?anonymous`. The URL must be https on `bookings.cloud.microsoft`, `outlook.office.com`, or `outlook.office365.com`; otherwise the site falls back to email. Only shared booking pages (`/book/<page>@<domain>/`) can be embedded; the default "Bookings with me" page (`/bookwithme/...`) only allows Microsoft sites to frame it, so the site links to it instead of embedding it. Setting `VITE_BOOKINGS_URL` to a shared booking page brings back the embedded calendar (iframe) automatically. Neither the deploy workflow nor `azure.yaml` sets it, so deployed builds use the default. It is not a Static Web App app setting.

### Local vs. deployed behavior

With the default "Bookings with me" page there is no iframe, so local and deployed behavior match: the button opens the booking page in a new tab. If you switch to a shared booking page, its embed is blocked over local `http` (Bookings sends `frame-ancestors https:`) and only loads on the deployed https site.

## 🎨 Customization

### Colors & Branding

Edit CSS variables in [app/src/App.css](app/src/App.css):

```css
:root {
  --primary-color: #3c2f2a;   /* Deep brown */
  --secondary-color: #6e5b51; /* Lighter brown */
  --accent-color: #c7a66a;    /* Warm gold */
  --bg-light: #fbf1d7;        /* Cream background */
}
```

### Content Updates

- **Hero Section**: [app/src/components/Hero.tsx](app/src/components/Hero.tsx)
- **Services**: [app/src/components/Services.tsx](app/src/components/Services.tsx)
- **Projects**: [app/src/components/Projects.tsx](app/src/components/Projects.tsx)
- **About**: [app/src/components/About.tsx](app/src/components/About.tsx)
- **Contact (Bookings)**: [app/src/components/Contact.tsx](app/src/components/Contact.tsx)

### Logos & Images

Place files in `app/public/images/`:

- `logos/site-logo-small.png` - Navbar & footer
- `logos/site-logo-large.png` - Hero section
- `logos/icon*.png` - Favicons
- `logos/icon192x192.png`, `logos/icon512x512.png` - PWA install icons
- `jerusalem-bg.jpg` - Hero background

## 🔐 Security & Configuration

### GitHub Secrets Required

- `AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN` - Deployment token

To report a vulnerability, see [SECURITY.md](./SECURITY.md).

## 📈 Monitoring & Analytics

Site analytics use Microsoft Clarity. No Application Insights or Log Analytics resources are provisioned; leftovers from the removed contact backend are listed in [docs/contact-backend-decommission.md](./docs/contact-backend-decommission.md).

## 💰 Cost Estimate

- **Static Web App**: Standard SKU (kept by owner decision, though it is no longer required)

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

### Bookings Calendar Does Not Load

1. Open the booking URL directly. "Some error occurred." means the URL is not a published booking page (for example `/book/<personal mailbox>/`); use the "Bookings with me" meeting link or a shared booking page URL from Microsoft 365 Bookings.
2. A "Bookings with me" page cannot be embedded (Microsoft only allows its own sites to frame it); the site links to it instead.
3. A shared booking page embed is blocked over local `http` (Bookings sends `frame-ancestors https:`); this is expected.
4. Email `inquiries@kingdavidconsulting.com` always remains available.

## 🚀 Deployment Checklist

- [ ] Test locally with `npm --prefix app run dev`
- [ ] Update content and branding
- [ ] Set up `azd` environment
- [ ] Run `azd up` to deploy
- [ ] Verify PWA installability (browser install prompt)
- [ ] Configure custom domain (optional)
- [ ] Confirm "Open booking page" on `/contact` opens the Bookings page with meeting times
- [ ] Check the 301 redirects in `staticwebapp.config.json` (including `/contact/thank-you`, `/azure-consulting-north-carolina` and the `/blog/*` routes), the 404 status and the trailing-slash 301 on the deployed site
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

