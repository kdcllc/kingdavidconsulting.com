# Azure Static Web App Deployment Setup

## Status

The site is an Azure Static Web App with a prerendered frontend and a small managed Functions API in `api/` (`contact` and `challenge` for the contact form, plus the private outreach admin API under `/api/outreach/*`, see [Outreach admin](outreach-admin.md)). `/contact` renders a contact form that fetches a quick-check question from `GET /api/challenge` and posts to `POST /api/contact`; the API sends the message through Azure Communication Services (ACS) Email. The site publishes no email address; the form is the only contact channel. JavaScript is required to send: without it the submit button is disabled, and a form-encoded post without a challenge token gets a `303` to the prerendered `/contact/error` page (`/contact/thank-you` only for the silent fake success on honeypot or spam hits).

> The earlier contact backend (a linked Azure Functions app, Table Storage, Microsoft Graph, Application Insights, Log Analytics) was removed from the repository. Its live Azure, Entra, and GitHub leftovers were removed on 2026-12-05. The one-time owner setup for the new form is in [Contact form setup](contact-setup.md).

## Overview

This document covers the deployment configuration for the site and its contact API: infrastructure provisioning, the GitHub Actions workflows, Static Web App app settings and behaviors, and post-deploy checks.

## Prerequisites

### Azure Resources (Auto-provisioned)

- Azure Static Web App, plus the contact-form resources. `infra/main.bicep` (`targetScope = 'resourceGroup'`) references the existing Static Web App (an `existing` resource, never redeployed, so it must already exist) and provisions an Azure Communication Services Email service with the custom domain `kingdavidconsulting.com` (domain management `CustomerManaged`), a Communication Service, and a Storage account (StorageV2, `Standard_LRS`, TLS 1.2) used for the rate-limit table (`ratelimits`) and the challenge nonce table (`challengenonces`). `azure.yaml` still defines a single `web` service, so `azd deploy` ships only the frontend, not the API (the Deploy workflow does).
- A second, Free-tier Static Web App for the tech blog (`swa-blog-<environment_name>`), also provisioned by `infra/main.bicep`. The Deploy workflow uploads `blog/dist` to it; the custom domain is bound by hand (see the [blog self-hosting runbook](blog-self-hosting.md)).
- The Standard SKU is kept (owner decision).

The contact form needs an Entra app registration for GitHub OIDC (used by the Infrastructure workflow) and six Static Web App application settings (see [Contact API app settings](#contact-api-app-settings)). The step-by-step owner setup is in [Infrastructure workflow](#infrastructure-workflow) and [Contact form setup](contact-setup.md).

## Configuration

### Contact API app settings

The API reads these **Static Web App application settings** at runtime (they are not build-time variables). If any is missing, `POST /api/contact` returns `500` with `server` and logs `missing app setting(s)`; the form then shows "Your message was not sent. Please try again in a few minutes." `POST /api/waitlist` also returns `500` if `STORAGE_CONNECTION_STRING`, `IP_HASH_SALT` or `CHALLENGE_SECRET` is missing (see [Waitlist](waitlist.md)); the waitlist needs no new settings. A missing `CHALLENGE_SECRET` also makes `GET /api/challenge` return `500` (a form-encoded contact post gets a `303` to `/contact/error`); the form instead shows "We could not load the quick check." with a "Try again" button and a disabled submit.

| Setting                     | Purpose                                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `ACS_CONNECTION_STRING`     | Communication Service connection string used to send mail                                                                             |
| `STORAGE_CONNECTION_STRING` | Storage connection string for the `ratelimits` and `challengenonces` tables, and the `waitlist` table (created by the API at runtime) |
| `MAIL_FROM`                 | Sender address (`DoNotReply@kingdavidconsulting.com`)                                                                                 |
| `CONTACT_TO`                | Inbox that receives contact messages (`info@kingdavidconsulting.com`); the visitor's address is set as Reply-To                       |
| `IP_HASH_SALT`              | Salt for hashing visitor IPs before they are stored                                                                                   |
| `CHALLENGE_SECRET`          | Secret that signs the quick-check challenge tokens (HMAC-SHA256)                                                                      |

The [Infrastructure workflow](#infrastructure-workflow) sets all six. For local development, see `api/local.settings.example.json`.

Behavior of the API: `GET /api/challenge` returns `{ question, token }` (`Cache-Control: no-store`), and the `POST /api/contact` JSON body must carry `challengeToken` and `challengeAnswer`. Responses are `200` ok, `400` invalid (with field errors; challenge failures use `fields.challenge` of `required`, `invalid` or `expired`), `413`, `429` rate limited (more than 5 requests per IP per hour) or ACS Email throttled the send (the rate limiter fails open if the table is unavailable), and `500` server. These are the JSON responses; a form post without JavaScript gets a `303` to `/contact/thank-you` or `/contact/error` instead. A filled honeypot field (`kdc_hp`) returns a silent `200` and sends no email, and so do spam content heuristics (more than 2 links in the message, a link in name or company, or HTML/BBCode markup). Rejections log only `contact: rejected <reason>`. After a successful send, an inquiry is also recorded in the [outreach admin](outreach-admin.md): it is added as a note (`Contact form (<topic>): <message>`, up to 2000 characters) to the lead with the sender's email, or to a new lead (source `contact form`, status `new`) when there is none; `privacy` topic requests are not recorded. When the message carries UTM values, a new lead's source is `contact form · <source / medium / campaign (content, term)>` (cut to 120 characters) and the note ends ` [via <the same values>]`; a long message is cut rather than the suffix. The email adds `Source:`, `Referrer:` and `Landing page:` lines for whichever attribution values are present. The API waits at most 2000 ms for this, and a failure is only logged, so the visitor's response does not change. Logs carry no personal data. No auto-reply is sent.

### infra/main.json

To change infrastructure values, edit `infra/main.bicep` and regenerate the ARM template:

```bash
az bicep build --file infra/main.bicep --outfile infra/main.json
```

> `infra/main.json` is a compiled artifact. Never hand-edit it — regenerate it from `main.bicep`, or the two drift and the deployed settings stop matching the template.

### Static Web App behavior

The root `staticwebapp.config.json` is the only config file (`app/staticwebapp.config.json` was deleted); the build copies it into `dist`.

- A `301` redirect from `/azure-consulting-north-carolina` to `/azure-migration-modernization`
- `301` redirects from `/case-studies`, `/projects` and `/clients` to `/work`, and from `/case-studies.md`, `/projects.md` and `/clients.md` to `/work.md`
- `301` redirects from `/waitlist` to `/agent-kit` and from `/waitlist.md` to `/agent-kit.md`
- A `301` redirect from `/index` to `/`
- 27 `301` redirects from old `/blog/<slug>` posts to `https://moedim.dev/posts/<slug>/`
- Rewrites: `/sitemap` serves `/sitemap.json` and `/info` serves `/info.json`
- Each page's markdown mirror (`/<path>.md`, home `/index.md`) sends a `Link: <page URL>; rel="canonical"` header pointing at its HTML page; `/llms-full.txt`, `/info.md`, `/info.txt`, `/info.json`, `/site.json` and `/sitemap.json` send `X-Robots-Tag: noindex`, as do the `/sitemap` and `/info` rewrite aliases
- `/api/*` responses carry `Cache-Control: no-store`
- `platform.apiRuntime` is `node:22` for the managed Functions API
- `responseOverrides` maps `404` to `/404.html` with status 404
- `trailingSlash: never`; there is no `navigationFallback`
- Security headers on every response (`globalHeaders`): `Strict-Transport-Security` (`max-age=31536000; includeSubDomains`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and a `Permissions-Policy` that disables camera, microphone, geolocation, payment and usb
- The Content Security Policy is sent as `Content-Security-Policy-Report-Only`, so it reports violations without blocking; the enforced `Content-Security-Policy` header was removed. Scripts are limited to `'self'` plus `www.clarity.ms` and `scripts.clarity.ms`, with `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` and `frame-ancestors 'none'`. The policy has no `frame-src` directive (the Bookings embed was removed). `app/src/test/securityHeaders.test.ts` guards these headers

### Build output

The build is `tsc -b && vite build && node scripts/prerender.mjs && node scripts/og-images.mjs`. Each public page is its own lazily loaded JS chunk (preloaded by its prerendered HTML), all CSS is in a single stylesheet, and `scripts/og-images.mjs` writes a 1200×630 share image per indexable route (except `/`, which uses `og-default.png`) to `dist/images/og/`, at most 200 KB each. It produces static HTML per route (`dist/<path>/index.html`), `dist/404.html`, the contact status pages `/contact/thank-you` and `/contact/error`, the noindex admin shell `/admin`, `sitemap.xml`, per-page markdown (`/<path>.md`, home `/index.md`), and `llms-full.txt`.

To check a build locally, run these in `app/`: `npm run serve:dist` (serves `app/dist` on port 4173) and `npm run verify:dist` (built-site checks, which include these SEO signals: `Organization` JSON-LD `@id` and `sameAs` with `@type` exactly `Organization`, each page's `WebPage`-family node found by its `#webpage` `@id` with a `YYYY-MM-DD` `dateModified`, social image alt text, the robots meta tag, the `/pricing` `OfferCatalog` with `unitCode` `MON` on monthly prices, the home hero image preload, sitemap `<lastmod>` per route, the `robots.txt` `Disallow` and `Content-Signal` lines, the IndexNow key file and the markdown canonical `Link` headers). It also checks that each indexable page has exactly one `<h1>` of at most 12 words and a title ending `| King David Consulting`, that every indexable page except `/` is linked from the `<main>` of at least 2 other indexable pages, the `/contact` canonical, each page's OG image (1200×630 PNG, at most 200 KB; 300 KB for the home `og-default.png`), one stylesheet and no navbar logo preload per page, JS budgets (entry script at most 105 KB gzip; entry plus modulepreloads at most 120 KB gzip), and that `/forward-deployed-engineer`, `/fde-vs-staff-augmentation`, `/sample-deliverables` and `/for-microsoft-partners` are in `sitemap.xml` and `llms-full.txt`. `serve:dist` also takes `--dir <path>` to serve a folder other than `app/dist`. It does not apply the `staticwebapp.config.json` routes or redirects, and `vite preview` does not serve per-route prerendered HTML, so use `serve:dist`.

## Custom domains

The Static Web App `swa-kdcllc-prod` (resource group `rg-kdcllc-prod`) serves both `kingdavidconsulting.com` and `www.kingdavidconsulting.com`. Canonical URLs use the apex. The `www` record is a CNAME in the `kingdavidconsulting.com` DNS zone (in the resource group of the same name) pointing at the Static Web App's default hostname, and the hostname was added with:

```bash
az network dns record-set cname set-record -g kingdavidconsulting.com -z kingdavidconsulting.com -n www -c proud-glacier-0d608d60f.3.azurestaticapps.net --ttl 3600
az staticwebapp hostname set -n swa-kdcllc-prod -g rg-kdcllc-prod --hostname www.kingdavidconsulting.com --validation-method cname-delegation
```

`www` does **not** redirect to the apex yet; it returns `200` with apex canonicals. Remaining owner step: in the Azure portal, open Static Web App `swa-kdcllc-prod` > **Custom domains**, select `kingdavidconsulting.com` and choose **Set default**. Then `curl -sI https://www.kingdavidconsulting.com/` should return a `301` to `https://kingdavidconsulting.com/`.

## Deployment Steps

### Site and API (primary path)

Merge to `master`. The [Deploy workflow](#github-deployment) lints, tests and builds `app/`, `api/` and `blog/`, ships both the site and the API to the Static Web App, and ships the blog to its own Static Web App. This is the only path that ships the API.

### Infrastructure changes

Run the [Infrastructure workflow](#infrastructure-workflow) (GitHub Actions > Infrastructure > Run workflow). It deploys `infra/main.bicep` and sets the Static Web App application settings.

`azd provision` is also safe for infrastructure changes. It reads `infra/main.parameters.json`, which maps `environmentName` to `${AZURE_ENV_NAME}`, `location` to `${AZURE_LOCATION}` and `linkEmailDomain` to `${AZURE_LINK_EMAIL_DOMAIN=true}`, so a verified email domain stays linked by default. `azd provision` does not set the application settings; the Infrastructure workflow does.

```bash
azd auth login
azd provision
```

### New environment with azd

`infra/main.bicep` references the Static Web App as an `existing` resource, so the Static Web App must already exist. On a brand-new environment the email domain is not verified yet, so turn off linking for the first provision:

```bash
azd env new
azd env set AZURE_LINK_EMAIL_DOMAIN false
azd provision
# after the domain is verified:
azd env set AZURE_LINK_EMAIL_DOMAIN true
azd provision
```

### azd up and azd deploy (secondary)

`azd up` (provision, then deploy) and `azd deploy` deploy only the `web` service in `azure.yaml`. They do **not** ship the API; use the Deploy workflow for releases.

> **Warnings.**
>
> - `azd deploy` and `azd up` do **not** ship the API; the Deploy workflow does.
> - The `Microsoft.Communication` resource provider must be registered on the subscription; a Contributor on the resource group cannot register it.

## Deployment Outputs

After successful provisioning, the Bicep template outputs:

- `AZURE_LOCATION`
- `AZURE_TENANT_ID`
- `AZURE_STATIC_WEB_APP_NAME` - Name of the Static Web App
- `AZURE_STATIC_WEB_APP_URL` - URL of your website
- `AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN` - the deployment token (secure output)
- `AZURE_BLOG_STATIC_WEB_APP_NAME` - Name of the blog Static Web App
- `communicationServiceName` - Name of the Communication Service
- `storageAccountName` - Name of the Storage account
- `mailFrom` - Sender address (`DoNotReply@<emailDomainName>`)
- `emailDomainVerificationRecords` - DNS records needed to verify the email domain

Template parameters: `blogLocation` (region of the blog Static Web App, default `eastus2`), `emailDomainName` (default `kingdavidconsulting.com`), `dataLocation` (default `United States`), and `linkEmailDomain` (default `false` in the template; `infra/main.parameters.json` sets it from `AZURE_LINK_EMAIL_DOMAIN`, default `true`, for azd).

## Infrastructure workflow

`Infrastructure` (`.github/workflows/infra.yml`) provisions `infra/main.bicep` and configures the Static Web App application settings. It is manual (`workflow_dispatch`), runs only on `master`, uses the `production` environment, and signs in to Azure with OIDC using the environment secrets `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, and `AZURE_SUBSCRIPTION_ID`. It never deploys site content.

Inputs: `resource_group` (existing group holding the Static Web App), `location` (must equal the Static Web App region), `environment_name` (default `kdcllc-prod`; `swa-<name>` is the Static Web App), and `link_email_domain` (default `false`).

What a run does:

- Keeps the email domain linked once its status is `Verified`, even when `link_email_domain` is `false`.
- Deploys `infra/main.bicep`, then sets `ACS_CONNECTION_STRING`, `STORAGE_CONNECTION_STRING` and `MAIL_FROM` on every run, `CONTACT_TO` from the `CONTACT_TO` production secret (an existing value is kept if the secret is empty, and the run fails if neither exists), and `IP_HASH_SALT` and `CHALLENGE_SECRET` only once each (generated when absent, never overwritten; `CHALLENGE_SECRET` uses `openssl rand -base64 32`, masked).
- Prints the DNS verification records and the next owner step in the job summary.
- Never redeploys the Static Web App: `main.bicep` only references it as an `existing` resource, so its GitHub link and settings are left untouched.

Owner one-time steps, in order (details in [Contact form setup](contact-setup.md)):

1. Register the `Microsoft.Communication` resource provider on the subscription.
2. Create an Entra app registration with a federated credential (this repository, environment `production`) and give it Contributor on the resource group.
3. Add the secrets `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, and `CONTACT_TO` to the `production` environment.
4. Merge to `master` so the Deploy workflow ships the form and the API, then dispatch Infrastructure on `master` immediately (until it creates `CHALLENGE_SECRET`, both API endpoints return `500` and the form shows the quick-check failure).
5. Run Infrastructure with `link_email_domain` false, using the resource group and the Static Web App region.
6. Add the Domain, SPF, DKIM and DKIM2 records from the job summary (merge the ACS SPF include into the existing Microsoft 365 SPF record).
7. Verify the domain in the Azure portal or with `az communication email domain initiate-verification`, then re-run Infrastructure with `link_email_domain` true; later runs keep the link.

Until the domain is verified and linked, the form returns `server` and shows "Your message was not sent. Please try again in a few minutes." Until `CHALLENGE_SECRET` exists, the form instead shows "We could not load the quick check." with a disabled submit.

## Read access to analytics data

The analytics tables live in the storage account. `infra/main.bicep` can grant one principal the built-in **Storage Table Data Reader** role on that account only (no Contributor, no account keys). It is off by default. To grant it to yourself with azd, which needs owner rights (permission to create role assignments):

```bash
azd env set AZURE_DATA_READER_PRINCIPAL_ID $(az ad signed-in-user show --query id -o tsv)
azd provision
```

For a group or service principal, also pass the `dataReaderPrincipalType` template parameter (default `User`); `infra/main.parameters.json` does not map it.

The manual [Infrastructure workflow](#infrastructure-workflow) (`.github/workflows/infra.yml`) deploys `main.bicep` without `dataReaderPrincipalId`, so it creates no assignment. Passing it there would need an identity that is allowed to create role assignments, and Contributor is not.

## GitHub deployment

Three workflows live in `.github/workflows/`:

- `CI` (`ci.yml`) runs on `pull_request` to `master`/`main` and on `workflow_dispatch`. It has `contents: read` permissions and uses no secrets.
  - Job `build` first runs the step "Reject tracked PDFs outside app/public" at the repository root, which fails if any tracked PDF exists outside `app/public/` or if `git ls-files` fails. It then runs the step "Check design layout" (layer placement, directory naming and test location per `design/layout.txt`; see [the architecture ADR](../design/adr/0001-architecture.md)), and then the shared local composite action `.github/actions/verify/action.yml` (also used by Deploy), which sets up Node from `.nvmrc` (22, with `check-latest: true`) and runs, in `app/`: `npm ci`, lint, `format:check`, `arch`, `deadcode` and `test:coverage`; then, in `api/`: `npm ci`, lint, `format:check`, `arch`, `deadcode`, typecheck, `test:coverage` and build, and checks that `api/dist/mcp/main.js` was built; then, in `app/`, `npm run build` (typecheck and build) and `npm run verify:dist`; then, in `blog/`, lint, `format:check`, `arch`, typecheck, `test:coverage`, build and `verify:dist` (the blog's `npm ci` runs earlier, before the `api/` checks, because the `api/` dead-code check covers the whole repository). Last, it compiles `infra/main.bicep` and `infra/mcp-connector.bicep` with `az bicep build` (no Azure sign-in).
  - Job `dependency-review` runs on pull requests only, with `contents: read`, and uses `actions/dependency-review-action` with `fail-on-severity: high`.
  - Job `secret-scan`: gitleaks v8.30.1 (container image, pinned by sha256 digest) with `.gitleaks.toml`, `--redact --no-banner`. On a pull request it scans the PR commit range; on a manual run it scans the full history.
  - `build`, `secret-scan` and `dependency-review` are the status checks branch protection requires on `master`.
- `Deploy` (`deploy.yml`) runs on push to `master`/`main` and on `workflow_dispatch`. It is not triggered by pull requests.
  - Concurrency group `deploy-production`; environment `production` (url `https://kingdavidconsulting.com`).
  - It runs the same `Verify` composite action as CI (lint, format, architecture, dead-code, coverage-enforced tests, typecheck and builds for `app/`, `api/` and `blog/`, plus `verify:dist`), fetches the GeoIP city data (`node api/scripts/update-geoip.mjs`, which writes `api/data/geoip-city.bin.gz` from DB-IP City Lite so it ships with the API; it continues on error with a 15-minute timeout, and a failure only leaves visitor locations blank), copies `blog/dist/search-index.json` to `api/data/blog-posts.json` (the "Ship the blog post manifest" step, which gives the admin its article titles; it continues on error, and a missing file only leaves titles blank), prunes API dev dependencies (`npm prune --omit=dev`), packages the connector (below), and checks that `app/dist/staticwebapp.config.json` exists.
  - It packages the Claude lead connector (the built `api/dist` and production `node_modules`, plus `connector/host.json` and `connector/package.json`) into a zip outside `api/`.
  - It fails if the deployment token secret is empty, then deploys with `Azure/static-web-apps-deploy` (pinned to the v1 commit SHA; action `upload`, `app_location: app/dist`, `api_location: api`, `skip_app_build`, `skip_api_build`).
  - Right after the site upload, the `Notify IndexNow` step runs `node app/scripts/indexnow.mjs`, which submits the URLs in `app/dist/sitemap.xml` to IndexNow using the public key in `app/public/indexnow-key.txt` (served at `/indexnow-key.txt`), after polling the live `/sitemap.xml` up to 12 times, 10 s apart, until it matches `app/dist/sitemap.xml`, and then checking that the key file is live; it warns and skips otherwise. It uses no secrets, continues on error and has a 5-minute timeout, and the script exits 0 with a `::warning::` on any failure, so it never fails the deploy.
  - Before the site upload, it signs in to Azure by OIDC (`id-token: write`, production secrets `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`), deploys `infra/mcp-connector.bicep` (passing the connector's blog-publishing GitHub App settings from the repository variables `BLOG_GITHUB_APP_ID` and `BLOG_GITHUB_APP_INSTALLATION_ID` and the secret `BLOG_GITHUB_APP_PRIVATE_KEY`; see the [connector README](../connector/README.md#blog-tools)) to the Static Web App's resource group (one step looks it up for both the connector and the blog; repository variable `AZURE_RESOURCE_GROUP` overrides the lookup; `MCP_LOCATION` overrides the region, which defaults to the storage account's), and sets the site setting `MCP_RESOURCE_URL`, so the site's API starts with it (Static Web Apps managed functions pick up settings when the site is deployed). After the upload it zip-deploys the connector and checks that `/api/oauth/authorize` no longer answers 503. These connector steps continue on error so the site always ships, and a final step marks the run failed if they did. This creates the connector's Function App on the first run. See [Claude connector](outreach-admin.md#claude-connector-add-leads-from-claude).
  - After the site upload and IndexNow, it checks that `blog/dist/staticwebapp.config.json` exists, reads the blog app's deployment token through the same OIDC sign-in (the `BLOG_SWA_NAME` repository variable, else the first `swa-blog-*` app in the resource group) and uploads `blog/dist`. The blog deploy does not depend on the connector infrastructure step: it needs only the Azure sign-in, the config check and the shared resource group lookup. If the blog app does not exist yet, it warns and skips the upload; a failed config check (which continues on error), token read or upload marks the run failed at the end. See the [blog self-hosting runbook](blog-self-hosting.md).
- Secret: `AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN`. There is no fallback to the legacy secret `AZURE_STATIC_WEB_APPS_API_TOKEN`.
- `Infrastructure` (`infra.yml`) is described in [Infrastructure workflow](#infrastructure-workflow).
- All workflow actions are pinned to full commit SHAs with a version comment (`actions/checkout` v7.0.1, `actions/setup-node` v7.2.0, `actions/dependency-review-action` v5.0.1, `Azure/static-web-apps-deploy` v1, `azure/login` v3.1.1; the local `./.github/actions/verify` composite is referenced by path), and every checkout sets `persist-credentials: false`.
- `.github/CODEOWNERS` assigns `/.gitleaks.toml`, `/.github/` and `/SECURITY.md` to the repository owner.
- `.gitleaks.toml` extends the default gitleaks rules with a narrow allowlist. Dependabot (`.github/dependabot.yml`) opens weekly updates for npm in `/app` and `/api` and for GitHub Actions in `/`.
  - For `/app`, npm updates for the Vite/Vitest toolchain (`vite`, `@vitejs/*`, `vitest`, `@vitest/*`, `vite-plugin-pwa`, `@testing-library/jest-dom`) are grouped in one `vite-stack` PR (major, minor and patch); other npm minor/patch updates go in `npm-minor-patch`.
  - For `/api`, `@azure/*` updates are grouped in `azure-sdk`; `typescript`, `eslint`, `@eslint/*`, `typescript-eslint` and `@typescript-eslint/*` in `typescript-lint`, and `vitest` and `@vitest/*` in `vitest` (both including majors); other minor/patch updates go in `npm-minor-patch`.
  - GitHub Actions minor/patch updates are grouped in `actions-minor-patch`.
  - TypeScript 6.1 and newer is ignored because typescript-eslint's peer range does not allow it yet.

## Post-deploy checks

These are checked on the deployed site; the local servers do not apply Static Web App routes or redirects.

1. **Contact form** - on `/contact`, answer the quick check, submit the form and confirm the inline success state and that the email arrives at the `CONTACT_TO` inbox.
2. `/contact/thank-you` and `/contact/error` return `200`, and their HTML has a `<meta name="robots" content="noindex…">` tag.
3. `/azure-consulting-north-carolina` returns a `301`, `/case-studies` (or `/projects` or `/clients`) returns a `301` to `/work`, `/case-studies.md` returns a `301` to `/work.md`, `/waitlist` returns a `301` to `/agent-kit` (and `/waitlist.md` to `/agent-kit.md`), and an old `/blog/<slug>` URL returns a `301` to `moedim.dev`.
4. An unknown path returns the `404.html` page with status `404`.
5. A trailing-slash URL returns a `301` to the slash-less URL (`trailingSlash: never`).
6. `/index` returns a `301` to `/`. `https://www.kingdavidconsulting.com/` returns `200` until the portal **Set default** step in [Custom domains](#custom-domains), and a `301` to the apex after it.
7. **Outreach admin** - signed out, `/admin` and `/api/outreach/leads` redirect to Microsoft sign-in; signed in with the `admin` role, `/admin` lists leads; `curl -I` on `/admin` shows `X-Robots-Tag: noindex, nofollow`. See [Outreach admin](outreach-admin.md).

If the challenge cannot load (for example `CHALLENGE_SECRET` is missing), the form shows "We could not load the quick check." with a "Try again" button and a disabled submit. If the form cannot send, it shows "Your message was not sent. Please try again in a few minutes." The site publishes no email address.

## Local `.azure/` directory

`.azure/` is gitignored and untracked. It holds local azd state and secrets (for example `.azure/kdcllc-prod/.env`). Never commit it.

## Cleanup

To remove all deployed resources:

```bash
azd down
```

This removes the Static Web App and the other resources `azd` provisioned for the environment. `infra/main.bicep` is resource group-scoped (`targetScope = 'resourceGroup'`), so whether the resource group itself is deleted is not verified here. The template now also defines ACS and Storage resources; check the resource group in Azure afterwards.

## Additional Resources

- [Contact form setup](contact-setup.md)
- [Blog self-hosting runbook](blog-self-hosting.md)
- [Azure Static Web Apps](https://learn.microsoft.com/en-us/azure/static-web-apps/)
- [Azure Developer CLI (azd)](https://learn.microsoft.com/en-us/azure/developer/azure-developer-cli/)
