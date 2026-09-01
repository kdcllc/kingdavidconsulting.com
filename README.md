# King David Consulting LLC Website

Modern AI & Software Consulting website built with **React**, **TypeScript**, and **Vite**, deployed on **Azure Static Web Apps** using **Azure Developer CLI** and **Bicep** infrastructure as code.

This app is a Progressive Web App (PWA) with offline support using `vite-plugin-pwa`.

## 🚀 Tech Stack

- **Frontend**: React 19 + TypeScript + Vite
- **Contact Form**: Reactive inquiry form with local and server-side validation, persists to Azure Table Storage, pending email notification delivery setup
- **Analytics**: Microsoft Clarity
- **Hosting**: Azure Static Web Apps
- **Infrastructure**: Bicep + Azure Developer CLI
- **CI/CD**: GitHub Actions
- **Styling**: CSS3 with custom properties
- **PWA**: Offline caching via Workbox, installable app manifest

## 📁 Project Structure

```
kingdavidconsulting.com/
├── app/                        # React frontend
│   ├── src/
│   │   ├── components/         # React components
│   │   │   ├── Navbar.tsx
│   │   │   ├── Hero.tsx
│   │   │   ├── Services.tsx
│   │   │   ├── Projects.tsx
│   │   │   ├── About.tsx
│   │   │   ├── Contact.tsx
│   │   │   └── Footer.tsx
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
│   └── abbreviations.json     # Resource naming conventions
├── .github/workflows/
│   └── azure-static-web-apps.yml
├── azure.yaml                  # Azure Developer CLI config
├── dev-start.sh               # Local dev script
├── staticwebapp.config.json
└── swa-cli.config.json
```

## 🚀 Basic Contribution

To contribute to this repo:

```bash
cd app && npm install     # install dependencies
npm run dev              # start dev server (http://localhost:5173)
git add . && git commit -m "your message" && git push  # push changes
```

The site deploys automatically to production via GitHub Actions when you push to `main`.

---

## 🛠️ Quick Start - Local Development

### Prerequisites

- Node.js 18+ and npm
- Azure CLI
- Azure Developer CLI (`azd`)

### 1. Install Dependencies

```bash
# Frontend dependencies (auto-installed by dev-start.sh, but you can install manually)
cd app && npm install
```

**Note:** There is no root `package.json` — all dependencies are in `app/`. The `dev-start.sh` script handles installation automatically.

### 2. Start Development Server

```bash
chmod +x dev-start.sh
./dev-start.sh
```

This will:

- Install dependencies
- Start Vite dev server on <http://localhost:5173>
- Enable PWA in dev (service worker runs in module mode)

### 3. PWA Testing & Preview

```bash
# Build production assets (generates sw.js and manifest)
cd app && npm run build

# Preview locally with service worker
cd app && npm run preview
```

In Chrome DevTools → Application → Service Workers:

- Toggle "Offline" and reload to verify offline behavior
- You should see "App ready to work offline" in the console
- When a new version is available, you’ll be prompted to reload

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

2. **Start the dev server** and verify locally
   ```bash
   ./dev-start.sh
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

### Deploy Infrastructure & Application

```bash
# Provision Azure resources and deploy
azd up

# This will:
# 1. Create Azure Resource Group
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
     --name swa-kingdavidconsulting \
     --resource-group rg-kingdavidconsulting
   ```

4. **Add GitHub Secret**
   - Go to GitHub repo → Settings → Secrets and variables → Actions
   - Add `AZURE_STATIC_WEB_APPS_API_TOKEN` with the deployment token

### Method 2: GitHub Actions (Automatic)

Push to main branch triggers automatic deployment:

```bash
git add .
git commit -m "Update website"
git push origin main
```

## 📊 Contact Form

**Status**: ✅ **Storage & Validation Working** | ⏳ **Email Delivery Pending** 

The contact form submits to `/api/contact` endpoint which:

1. **Validates** the inquiry locally and server-side
2. ✅ **Persists** to Azure Table Storage (`ContactInquiries` table)
3. ⏳ **Email notification** via Microsoft Graph (pending Exchange mailbox permissions)
4. **Shows fallback contact** if validation or persistence fails

### How It Works

```
User Submission
  ↓
Local Client Validation
  ↓
POST /api/contact (via SWA backend routing)
  ├─ Rate Limit Check (5/hour per IP)
  ├─ Field Validation
  ├─ Anti-Spam Verification
  ├─ Persist to Table Storage ✅
  ├─ Send Graph Email Notification ⏳ (pending)
  └─ Return Success/Error
```

### Current Implementation Status

**What's Working:**
- ✅ Form validation and submission from browser
- ✅ Static Web App routes requests to Azure Function backend (via linkedBackends)
- ✅ Server-side validation and anti-spam checks
- ✅ Data persists to Azure Table Storage with metadata
- ✅ Fallback contact information displayed on errors

**What requires tenant configuration:**
- Entra ID app registration with `Mail.Send` **application** permission and admin consent
- A licensed Exchange Online mailbox for `GRAPH_SENDER_EMAIL`

### Configuration for Email Delivery

The Function App settings are provisioned by `infra/main.bicep` and are authoritative — settings added by hand in the portal are erased on the next `azd provision`. Tenant ID, client ID, sender and recipient are parameter defaults in the template; only the client secret has no default, so azd prompts for it once and stores it in the (gitignored) azd environment:

```bash
azd provision   # prompts for graphClientSecret — the Value column, not the Secret ID
azd deploy
```

Send As permissions are **not** required: mail goes through `POST /users/{sender}/sendMail` and the message carries no explicit `from`.

Verify with the diagnostics endpoint, which reports which settings are present without echoing any secret:

```bash
curl "https://func-{environment}.azurewebsites.net/api/health?code=<host-key>"
```

See [DEPLOYMENT_SETUP.md](./DEPLOYMENT_SETUP.md) for detailed setup instructions and Graph error decoding.

### Local Development

For local testing without Graph configuration, `api/local.settings.json` ships with `GRAPH_USE_MOCK=true`, which logs the composed email instead of sending it.

`GRAPH_USE_MOCK` must never be `"true"` in Azure — the mock reports success without sending. Missing credentials are a hard failure, never a silent fall back to the mock.

### Fallback Contact

If email delivery fails for any reason, the inquiry is still saved, the API responds with `"delivered": false`, the row stays at `status = pending_review`, and users see:

> If you don't hear from us soon, feel free to reach out directly: 
> info@kingdavidconsulting.com

This ensures users can always reach out, even if the automated pipeline has an issue.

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
- **Contact Form**: [app/src/components/Contact.tsx](app/src/components/Contact.tsx)

### Logos & Images

Place files in `app/public/images/`:

- `logos/site-logo-small.png` - Navbar & footer
- `logos/site-logo-large.png` - Hero section
- `logos/icon*.png` - Favicons
- `logos/icon192x192.png`, `logos/icon512x512.png` - PWA install icons
- `jerusalem-bg.jpg` - Hero background

## 🔐 Security & Configuration

### GitHub Secrets Required

- `AZURE_STATIC_WEB_APPS_API_TOKEN` - Deployment token
- `AZURE_CLIENT_ID` - Service principal (optional, for advanced auth)
- `AZURE_TENANT_ID` - Tenant ID (optional)
- `AZURE_SUBSCRIPTION_ID` - Subscription ID (optional)

## 📈 Monitoring & Analytics

### Enable Application Insights

```bash
azd monitor --overview
```

Or in Azure Portal:

1. Navigate to Static Web App
2. Application Insights → Enable
3. View metrics, logs, and performance

### View Logs

```bash
# Azure logs
az monitor app-insights query \
  --app <app-insights-name> \
  --analytics-query "traces | where message contains 'Contact'"
```

## 💰 Cost Estimate

- **Static Web App**: Free tier (sufficient for small business)
- **Total**: Essentially free for typical website traffic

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

### Contact Email Draft Does Not Open

1. Complete all required inquiry fields so local browser validation can pass.
2. Check that your browser and email client support opening `mailto:` links.

## 🚀 Deployment Checklist

- [ ] Test locally with `./dev-start.sh`
- [ ] Update content and branding
- [ ] Set up `azd` environment
- [ ] Run `azd up` to deploy
- [ ] Verify PWA installability (browser install prompt)
- [ ] Confirm offline functionality (DevTools → Application → Offline)
- [ ] Configure custom domain (optional)
- [ ] Enable Application Insights
- [ ] Test contact form in production
- [ ] Set up monitoring alerts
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

- Edit `staticwebapp.config.json` (root) and `app/staticwebapp.config.json`.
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
- Test locally with `./dev-start.sh` and visit the legacy path to confirm the 301.

