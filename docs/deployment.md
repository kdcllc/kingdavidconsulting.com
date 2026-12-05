# Azure Static Web App Deployment Setup

## Status

The site is a static Azure Static Web App. Contact is a Microsoft Bookings booking page that opens in a new tab from `/contact`, plus the email `inquiries@kingdavidconsulting.com`. There is no contact form, no `/api/contact`, and no `/contact/thank-you` page.

> The contact backend (Azure Functions `api/`, Table Storage, Microsoft Graph, Application Insights, Log Analytics) has been removed from the repository. Live Azure, Entra, and GitHub leftovers must be removed by hand - see [Contact backend decommission checklist](contact-backend-decommission.md).

## Overview

This document covers the deployment configuration for the static site: infrastructure provisioning, the GitHub Actions deployment, build-time configuration, Static Web App behaviors, and post-deploy checks.

## Prerequisites

### Azure Resources (Auto-provisioned)

- Azure Static Web App only. `infra/main.bicep` (`targetScope = 'resourceGroup'`) provisions nothing else, and `azure.yaml` defines a single `web` service.
- The Standard SKU is kept (owner decision), although it is no longer required now that there is no linked backend.

There is nothing to configure in Entra, Microsoft Graph, or Function App settings.

## Configuration

### Bookings URL (`VITE_BOOKINGS_URL`)

`VITE_BOOKINGS_URL` is optional and is read at **build time** through `import.meta.env` ([`app/src/site/contact.ts`](../app/src/site/contact.ts)). It is **not** a Static Web App application setting.

- Default: `https://bookings.cloud.microsoft/bookwithme/user/3adc73b7d73b4d5a9feb5af8cdb2d680@kingdavidconsulting.com/meetingtype/SVRwCe7HMUGxuT6WGxi68g2?anonymous`
- The URL must be `https` on `bookings.cloud.microsoft`, `outlook.office.com`, or `outlook.office365.com`. Anything else is ignored and the site falls back to email.
- Neither `.github/workflows/deploy.yml` nor `azure.yaml` sets it, so deployed builds use the default.

### infra/main.json

To change infrastructure values, edit `infra/main.bicep` and regenerate the ARM template:

```bash
az bicep build --file infra/main.bicep --outfile infra/main.json
```

> `infra/main.json` is a compiled artifact. Never hand-edit it — regenerate it from `main.bicep`, or the two drift and the deployed settings stop matching the template.

### Static Web App behavior

The root `staticwebapp.config.json` is the only config file (`app/staticwebapp.config.json` was deleted); the build copies it into `dist`.

- `301` redirects for `/contact/thank-you` and `/azure-consulting-north-carolina`
- `responseOverrides` maps `404` to `/404.html` with status 404
- `trailingSlash: never`; there is no `navigationFallback`
- The Content Security Policy `frame-src` allows Bookings

### Build output

The build is `tsc -b && vite build && node scripts/prerender.mjs`. It produces static HTML per route (`dist/<path>/index.html`), `dist/404.html`, `sitemap.xml`, per-page markdown (`/<path>.md`, home `/index.md`), and `llms-full.txt`.

To check a build locally, run these in `app/`: `npm run serve:dist` (serves `app/dist` on port 4173) and `npm run verify:dist` (built-site checks). `serve:dist` does not apply the `staticwebapp.config.json` routes or redirects, and `vite preview` does not serve per-route prerendered HTML, so use `serve:dist`.

## Deployment Steps

### Initial Deployment

```bash
# 1. Authenticate with Azure
azd auth login

# 2. Create a new environment
azd env new

# 3. Provision and deploy
azd up

# This will:
# - Provision into the resource group (the template is resource group-scoped)
# - Deploy Static Web App
# - Build and deploy the frontend
```

### Updating Configuration

To redeploy after a change:

```bash
azd deploy
```

## Deployment Outputs

After successful provisioning, the Bicep template outputs:

- `AZURE_LOCATION`
- `AZURE_TENANT_ID`
- `AZURE_STATIC_WEB_APP_NAME` - Name of the Static Web App
- `AZURE_STATIC_WEB_APP_URL` - URL of your website
- `AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN` - the deployment token (secure output)

## GitHub deployment

Two workflows live in `.github/workflows/`:

- `CI` (`ci.yml`) runs on `pull_request` to `master`/`main` and on `workflow_dispatch`. It has `contents: read` permissions and uses no secrets.
  - Job `build` (Node 22) first runs the step "Reject tracked PDFs outside app/public" at the repository root, which fails if any tracked PDF exists outside `app/public/`. The remaining steps run in `app/`: `npm ci`, lint, `npm test -- --run`, `npm run build` (typecheck and build), and `npm run verify:dist`.
  - Job `secret-scan`: gitleaks v8.30.1 (container image, pinned by sha256 digest) with `.gitleaks.toml`, `--redact --no-banner`. On a pull request it scans the PR commit range; on a manual run it scans the full history.
  - `build` and `secret-scan` are the status checks branch protection requires on `master`.
- `Deploy` (`deploy.yml`) runs on push to `master`/`main` and on `workflow_dispatch`. It is not triggered by pull requests.
  - Concurrency group `deploy-production`; environment `production` (url `https://kingdavidconsulting.com`).
  - It re-runs `npm ci`, lint, test, build and `verify:dist`, then checks that `app/dist/staticwebapp.config.json` exists.
  - It fails if the deployment token secret is empty, then deploys with `Azure/static-web-apps-deploy` (pinned to the v1 commit SHA; action `upload`, `app_location: app/dist`, `skip_app_build`, `skip_api_build`).
- Secret: `AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN`. There is no fallback to the legacy secret `AZURE_STATIC_WEB_APPS_API_TOKEN`.
- Neither workflow sets `VITE_BOOKINGS_URL`.
- All workflow actions are pinned to full commit SHAs with a version comment (`actions/checkout` v7.0.1, `actions/setup-node` v7.2.0, `Azure/static-web-apps-deploy` v1), and every checkout sets `persist-credentials: false`.
- `.github/CODEOWNERS` assigns `/.gitleaks.toml`, `/.github/` and `/SECURITY.md` to the repository owner.
- `.gitleaks.toml` extends the default gitleaks rules with narrow allowlists. Dependabot (`.github/dependabot.yml`) opens weekly updates for npm in `/app` and for GitHub Actions in `/`.
  - npm updates for the Vite/Vitest toolchain (`vite`, `@vitejs/*`, `vitest`, `@vitest/*`, `vite-plugin-pwa`, `@testing-library/jest-dom`) are grouped in one `vite-stack` PR (major, minor and patch); other npm minor/patch updates go in `npm-minor-patch`.
  - TypeScript 6.1 and newer is ignored because typescript-eslint's peer range does not allow it yet.

## Post-deploy checks

These are checked on the deployed site; the local servers do not apply Static Web App routes or redirects.

1. **Bookings** - on `/contact`, click "Open booking page" and confirm the booking page shows meeting times and "Continue as guest". (If `VITE_BOOKINGS_URL` is set to a shared `/book/` page, confirm the embedded calendar loads instead; embeds are blocked over local http.)
2. `/contact/thank-you` returns a `301`.
3. `/azure-consulting-north-carolina` returns a `301`.
4. An unknown path returns the `404.html` page with status `404`.
5. A trailing-slash URL returns a `301` to the slash-less URL (`trailingSlash: never`).

If the calendar does not load, the email contact path remains available.

## Local `.azure/` directory

`.azure/` is gitignored and untracked. It holds local azd state and secrets (for example `.azure/kdcllc-prod/.env`). Never commit it. The earlier tracked-secrets cleanup is recorded in [contact-backend-decommission.md](contact-backend-decommission.md#previously-deferred-tracked-azure-secrets-resolved).

## Cleanup

To remove all deployed resources:

```bash
azd down
```

This removes the Static Web App and the other resources `azd` provisioned for the environment. `infra/main.bicep` is resource group-scoped (`targetScope = 'resourceGroup'`), so whether the resource group itself is deleted is not verified here; check the resource group in Azure afterwards.

## Additional Resources

- [Contact backend decommission checklist](contact-backend-decommission.md)
- [Azure Static Web Apps](https://learn.microsoft.com/en-us/azure/static-web-apps/)
- [Azure Developer CLI (azd)](https://learn.microsoft.com/en-us/azure/developer/azure-developer-cli/)
