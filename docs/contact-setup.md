# Contact form setup (owner one-time steps)

The `/contact` page is a first-party form that posts to `POST /api/contact`. The API is a pair of
Azure Static Web Apps managed functions, `contact` and `challenge`, in [`api/`](../api/) (TypeScript, Functions v4). It sends
at most one Azure Communication Services (ACS) email per valid submission (content heuristics drop some; see below). This page lists the one-time
owner steps, in the order they must be done, and how to run the form locally. Deployment in general
is covered in [deployment.md](deployment.md).

## How it works

- The form has name, email, company (optional), topic and message fields, a "Quick check" numeric
  field, plus a hidden honeypot field named `kdc_hp`. `/contact?topic=<id>` preselects one of the 9 topics, including
  "Privacy request" (`privacy`), which the `/privacy` page links to.
- The request can carry optional first-touch attribution: `utm_source`, `utm_medium`, `utm_campaign`,
  `utm_content` and `utm_term`, the external referrer and the landing path. Each `utm_*` value is at most
  100 characters of letters, digits, space and `. _ ~ + - / :`; the referrer is reduced to origin and path
  (at most 300 characters) and the landing path is at most 200. A bad value is dropped and never causes a
  field error. Links with `&amp;` separators are still read. The notification email adds `Source:`,
  `Referrer:` and `Landing page:` lines for the values present. See
  [blog-and-attribution.md](blog-and-attribution.md).
- With JavaScript, the form fetches a quick-check question from `GET /api/challenge` after it
  mounts (submit stays disabled until it loads; a "Try again" button appears if it fails), waits at
  least 3.25 s after the load before posting, sends JSON to `POST /api/contact` and shows an inline success, field
  error, rate-limited or error state. The site publishes no email address; the form is the only
  contact channel. When sending fails, the form shows "Your message was not sent. Please try again
  in a few minutes."
  JavaScript is required to send: without it the prerendered submit button is disabled, and a
  form-encoded POST without a challenge token receives a 303 redirect to `/contact/error`
  (`/contact/thank-you` only for the silent fake success on honeypot or spam hits). Both pages are prerendered and `noindex`, and are not in the sitemap.
- Responses: `200` ok, `400` invalid input (with field errors; challenge failures use `fields.challenge` of `required`, `invalid` or `expired`), `413` request too large, `429`
  rate limited or ACS Email throttled the send, `500` server error. A filled honeypot gets the normal success response and no email is sent. Spam content heuristics (more than 2 links in the message, a link in name or
  company, or HTML/BBCode markup) also get the normal success response and no email.
- `GET /api/challenge` returns `{ question, token }` with `Cache-Control: no-store`: a question like
  "What is A plus|minus B?" (answers 0-18) and an HMAC-SHA256-signed token. `POST /api/contact` must
  carry `challengeToken` and `challengeAnswer`. A token must be 3 s to 2 h old and is single-use; a
  missing, forged, too-fast, stale or replayed token is `expired`, a wrong answer is `invalid` (and
  burns the token), and a missing or non-numeric answer is `required` (the token is not burned).
  Single-use nonces live in the Table Storage table `challengenonces` (same
  `STORAGE_CONNECTION_STRING`); a store error fails open. Rejections log only
  `contact: rejected <reason>`.
- Mail is sent through ACS Email from `MAIL_FROM` (`DoNotReply@kingdavidconsulting.com`) to
  `CONTACT_TO`, with Reply-To set to the visitor. There is no auto-reply.
- Rate limit: 5 requests per IP per hour. The IP is stored only as a salted hash (salted with
  `IP_HASH_SALT`) in the `ratelimits` Table Storage table. The limiter fails open if the table is
  unavailable. Logs carry no name, email, message or IP.
- After a successful send, the inquiry is recorded in the [outreach admin](outreach-admin.md): the API
  adds a note (`Contact form (<topic>): <message>`, up to 2000 characters) to the lead with the
  sender's email, or creates a lead (source `contact form`, status `new`) first when there is none.
  When there are `utm_*` values, a new lead's source is `contact form · <source / medium / campaign
(content, term)>` (cut to 120 characters) and the note ends with `[via <the same values>]`; a long
  message is cut, not the suffix.
  Requests with the `privacy` topic are not recorded. The API waits at most 2000 ms for this; a
  failure is only logged and never changes what the visitor sees.
- The API reads six Static Web App application settings (runtime settings, not build-time
  variables): `ACS_CONNECTION_STRING`, `STORAGE_CONNECTION_STRING`, `MAIL_FROM`, `CONTACT_TO`,
  `IP_HASH_SALT` and `CHALLENGE_SECRET`. If any is missing, `POST /api/contact` returns `500`
  `server`, logs "missing app setting(s)", and the form shows the error state. A missing
  `CHALLENGE_SECRET` also makes `GET /api/challenge` return `500` `server` (a form-encoded contact
  POST gets a 303 to `/contact/error`); the form instead shows "We could not load the quick check."
  with a "Try again" button and a disabled submit, so nothing can be sent.
- The waitlist sign-up (`POST /api/waitlist`, see [waitlist.md](waitlist.md)) reuses the quick-check
  challenge, the nonce table and the rate limiter (its keys are prefixed `w:` in `ratelimits`), and stores
  sign-ups in its own `waitlist` table. It needs no new settings. If `STORAGE_CONNECTION_STRING`,
  `IP_HASH_SALT` or `CHALLENGE_SECRET` is missing, `POST /api/waitlist` returns `500` `server`.

## Owner one-time steps

Do these in order. They follow the rollout of the contact-form change.

### 1. Register the `Microsoft.Communication` resource provider

The Azure subscription must have the `Microsoft.Communication` resource provider registered. A
resource-group Contributor cannot register it.

### 2. Create the OIDC app registration

The Infrastructure workflow signs in to Azure with OIDC (no stored client secret).

1. Create an app registration in Microsoft Entra ID.
2. Add a federated credential for this GitHub repository with the entity type "Environment" and the
   environment name `production`.
3. Assign the app the **Contributor** role on the resource group that holds the Static Web App.

### 3. Add the production environment secrets

In the repository's GitHub `production` environment, add:

- `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and `AZURE_SUBSCRIPTION_ID` (from the app registration and
  subscription)
- `CONTACT_TO`, the inbox that receives contact messages (`info@kingdavidconsulting.com`)

The workflow stops with an error if any `AZURE_*` secret is missing. `CONTACT_TO` is required on the
first run; later runs keep the existing `CONTACT_TO` app setting if the secret is empty.

### 4. Merge the pull request

Merging to `master` runs the Deploy workflow, which verifies the app, the API and the blog (lint,
format, arch, tests, builds) via the shared verify action, and ships the form, the API and the blog.
Note that `azd deploy` and `azd up` do **not** ship the API; see [Warnings](#warnings).

Until step 5 has created `CHALLENGE_SECRET`, both endpoints return `500` and the form shows "We could
not load the quick check." with a disabled submit. **Dispatch the Infrastructure workflow on `master`
immediately after merging.** Until step 7 is finished, the form returns `500` `server` on send and shows "Your message was not sent.
Please try again in a few minutes." Both are expected.

### 5. Run the Infrastructure workflow (domain not linked)

The Infrastructure workflow runs only on `master`, so run it after the merge: GitHub Actions >
Infrastructure > Run workflow. Inputs:

| Input               | Value                                                        |
| ------------------- | ------------------------------------------------------------ |
| `resource_group`    | The existing resource group that holds the Static Web App    |
| `location`          | The Azure region of the existing Static Web App (must match) |
| `environment_name`  | Default `kdcllc-prod` (the Static Web App is `swa-<name>`)   |
| `link_email_domain` | `false` (the default)                                        |

The run deploys [`infra/main.bicep`](../infra/main.bicep) (ACS Email Service with a customer-managed
`kingdavidconsulting.com` domain, the Communication Service, a Storage account and the tech blog's own
Free-tier Static Web App, see [blog-self-hosting.md](blog-self-hosting.md)), then sets the
application settings on the Static Web App:

- `ACS_CONNECTION_STRING`, `STORAGE_CONNECTION_STRING` and `MAIL_FROM` are set on every run.
- `CONTACT_TO` is set from the `CONTACT_TO` secret; if the secret is empty, an existing
  `CONTACT_TO` app setting is kept.
- `IP_HASH_SALT` and `CHALLENGE_SECRET` are each generated only once (when not yet set) and never
  overwritten. `CHALLENGE_SECRET` comes from `openssl rand -base64 32` and is masked.

Secrets are masked and not printed. The job summary lists the DNS verification records and the next
owner step. If neither the `CONTACT_TO` secret nor an existing `CONTACT_TO` app setting is present,
the run fails.

### 6. Add the DNS records

From the job summary, add the Domain, SPF, DKIM and DKIM2 verification records at the DNS host for
`kingdavidconsulting.com`.

The domain already has a Microsoft 365 SPF record. A domain should have a single SPF record, so
**merge** the ACS SPF include from the summary into the existing Microsoft 365 SPF record instead of
adding a second one.

### 7. Verify the domain, then link it

1. Verify the domain in the Azure portal, or with `az communication email domain initiate-verification`.
2. Re-run the Infrastructure workflow with `link_email_domain` set to `true`. Mail flows after this
   run.

Later runs keep the link automatically once the domain status is `Verified`, even with
`link_email_domain` left at `false`.

## Warnings

- `azd deploy` and `azd up` deploy only the `web` service in [`azure.yaml`](../azure.yaml). They do
  not ship the API; the Deploy workflow does.
- `azd provision` and `azd up` read [`infra/main.parameters.json`](../infra/main.parameters.json),
  which maps `linkEmailDomain` to `${AZURE_LINK_EMAIL_DOMAIN=true}`. They keep a verified domain
  linked by default, so `azd provision` is safe for infrastructure changes. On a brand-new
  environment the domain is not verified yet, so run `azd env set AZURE_LINK_EMAIL_DOMAIN false`
  before the first provision, and set it back to `true` after the domain is verified.
- `infra/main.bicep` references the Static Web App as an `existing` resource and never redeploys it,
  so the Static Web App must already exist.

## Local development

1. Install Azure Functions Core Tools v4 (`npm i -g azure-functions-core-tools@4`, or the package
   for your OS). The SWA CLI uses it to run the API.
2. Copy [`api/local.settings.example.json`](../api/local.settings.example.json) to
   `api/local.settings.json` (gitignored) and fill in the six settings (`CHALLENGE_SECRET` is `"<random-secret>"` in the example).
3. Install and build the API: `npm --prefix api ci && npm --prefix api run build`.
4. Start the Vite dev server: `npm --prefix app run dev` (port `5173`).
5. From the repository root, run `npx @azure/static-web-apps-cli start`. It reads
   [`swa-cli.config.json`](../swa-cli.config.json) (`appLocation` `app`, `apiLocation` `api`,
   `appDevserverUrl` `http://localhost:5173`), proxies the Vite dev server, starts the API, and
   serves both on `http://localhost:4280`.

To run only the API, use `npm --prefix api start` (`func start`). The API scripts in
[`api/package.json`](../api/package.json) are `build`, `test`, `test:coverage`, `typecheck`, `lint`, `format`, `format:check`, `arch`, `deadcode` and `start`.
`deadcode` checks `app/`, `api/` and `blog/`, using the root [`knip.json`](../knip.json).

The form and the API share one dependency-free contract, `api/src/shared/contract.ts`. The Vite dev
server is allowed to read it through `server.fs.allow` in [`app/vite.config.ts`](../app/vite.config.ts).
Parsed JSON is shape-checked by valibot schemas in `api/src/shared/schemas.ts` (API only; the app does not import it), while the field rules stay in `contract.ts`.
