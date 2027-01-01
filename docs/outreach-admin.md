# Outreach admin (`/admin`)

`/admin` is a private page where the owner keeps one list of outreach leads (Messianic ministries,
nonprofits, businesses and partners) with their status, notes, last contact and next follow-up, and a
dated outreach log for each lead. Only a Microsoft account invited with the custom role `admin` can open
the page or call its API. This page describes the feature, how access is enforced, and the one-time owner
steps. Deployment in general is covered in [deployment.md](deployment.md); the contact form, which shares
the storage account, in [contact-setup.md](contact-setup.md).

## What the admin does

The page has three tabs, **Outreach leads**, **Waitlist** and **Analytics**. Apart from the **Waitlist tab**
and **Analytics tab** items, the list below describes the Outreach leads tab.

- **Waitlist tab**: lists the sign-ups from the `/agent-kit` waitlist form, with counts per tier (hot, warm,
  cool) and for the ministry tag. Filter by tier, status or ministry only, and search by name, email or goal.
  Opening an entry shows every answer; you can edit its status, outcome and notes. **Export CSV** downloads
  `waitlist-YYYY-MM-DD.csv` of the filtered list. **Copy to outreach leads** creates a lead with source
  `waitlist`. If a lead already exists for the entry (the one it was copied to earlier, or one with the same
  email), no new lead is made. **Delete** removes an entry permanently after you confirm on the page; an
  outreach lead copied from it is kept. The tab still works when the outreach leads list fails to load.
  Retention is manual; see [waitlist.md](waitlist.md).
- **Analytics tab**: page views of the main site and the blog, from the site's own cookieless counter. Choose
  All, Main site or Blog and the last 7, 30 (default) or 90 days (UTC). Cards show views for the last 7 days,
  the last 30 days and all time, plus daily unique visitors (summed) over the chosen range. All and Blog
  include the Hashnode history (1,883 views through 2026-12-31): a note says so, and the views-per-day chart
  stacks the imported views. The chart has y-axis gridlines; its bars are one tab stop, moved through with the
  Left and Right arrow, Home and End keys, and show the day's count. The bars' labels are what a screen reader
  reads (there is no separate table). For All
  and Blog, an **Articles** table lists each post's title, read time, views in the range and all-time views;
  its rows are the posts in the Deploy workflow's post list and the Hashnode history, not other viewed paths
  (viewed paths are listed only when that post list is empty). A world map shades countries and adds city
  bubbles, with tooltips on hover or keyboard focus. Below it are **Top countries** and **Top cities**
  tables, AI assistant referrals (ChatGPT, Perplexity, Gemini, Claude and Copilot, from the referrer), and
  tables of top pages, referrers, devices, browsers, operating systems and UTM sources. When the range starts
  before 2027-01-01, a note under the Referrers table says that visits between the main site and the blog are
  shown as referrers from 1 January 2027. Location data: IP
  geolocation by DB-IP ([db-ip.com](https://db-ip.com)), CC BY 4.0. Map: Natural Earth.
- **Dashboard**: a count of leads per status and a "Follow-ups due" count (leads whose next follow-up date
  is today or earlier and whose status is not won, lost or do not contact).
- **Lead table**: organization, type, contact, country, status, last contacted and next follow-up. Filter by
  type and status, search by organization, contact or email. Rows with a follow-up due are highlighted.
- **Add, edit and delete leads**. A lead holds organization (required), type, contact name, email, website,
  country, status, notes, last contacted date, next follow-up date and source, plus an id and created/updated
  timestamps.
  - Types: ministry, business, nonprofit, partner (default business).
  - Statuses: new, contacted, replied, meeting, proposal, won, lost, do not contact (default new).
- **Outreach log**: each lead has dated entries of kind email, call, meeting or note, each with a short
  summary. Adding an email, call or meeting entry sets the lead's last contacted date (to the later of the
  existing date and the entry's date) and moves a `new` lead to `contacted`. A note changes neither.
  Deleting a lead deletes its log.
- **Contact form inquiries**: after the contact form's email is sent, the inquiry is also recorded here. If a
  lead already has the sender's email, the inquiry is added to its log as a note "Contact form (<topic>):
  <message>" (cut to 2000 characters). Otherwise a lead is created first, with source `contact form` and
  status `new`, and gets the same note. Its organization is the company given, or else the email domain.
  When the form has `utm_*` values, a new lead's source is `contact form · <source / medium / campaign
(content, term)>` (cut to 120 characters; an existing lead keeps its source) and the note ends with
  `[via <the same values>]`.
  Inquiries with the privacy topic are not recorded. The form waits at most 2 seconds for this, and a
  failure is only logged: it never changes what the visitor sees.
- **CSV import**: upload a `.csv` file and pick a default type for rows without one. Rows are validated,
  sent to the API in batches one after another, and the page shows how many were created, skipped as
  duplicates, and rejected (with the CSV line number and the field errors). Each batch is saved all or
  nothing. If a batch fails, none of its rows are saved, the import stops there (earlier batches stay saved),
  and the page says how many rows may not have been saved.
- **CSV export**: downloads `outreach-leads-YYYY-MM-DD.csv` of the currently filtered list. Cells that start
  with `=`, `+`, `-`, `@`, a tab or a carriage return are prefixed with `'` so spreadsheet apps do not run
  them as formulas. Importing an exported file keeps that `'` in the stored value.
- **Write email (proposal emails)**: writes, previews and sends one proposal email to one lead through
  Azure Communication Services Email. See [Proposal emails](#proposal-emails). Every send is one email, to
  that lead only, after you preview the exact text and press Send.
- **Email (mailto)**: a plain `mailto:` link that opens a draft in your own mail app, as before. Log that
  email afterwards as an outreach entry.
- Both are hidden when the lead has no email or its status is do not contact.
- The page shows the signed-in account (from `/.auth/me`) and a Sign out link
  (`/.auth/logout?post_logout_redirect_uri=/`).
- The page is never indexed: it is served with a `noindex` head and the `X-Robots-Tag: noindex, nofollow`
  header, it is not in the sitemap, the llms files or the markdown copies, Microsoft Clarity does not
  record it, and the page-view beacon skips it.

## Routes

| Path                                     | Method    | Purpose                                                                                                                 |
| ---------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------- |
| `/admin` (and `/admin/*`)                | GET       | The admin page.                                                                                                         |
| `/api/outreach/leads`                    | GET       | List leads (newest update first).                                                                                       |
| `/api/outreach/leads`                    | POST      | Create a lead → `201`.                                                                                                  |
| `/api/outreach/leads/{id}`               | PUT       | Update a lead.                                                                                                          |
| `/api/outreach/leads/{id}`               | DELETE    | Delete a lead and its outreach log → `204`.                                                                             |
| `/api/outreach/leads/{id}/activities`    | GET       | List a lead's outreach log (newest first).                                                                              |
| `/api/outreach/leads/{id}/activities`    | POST      | Add an outreach entry → `201` with the entry and the updated lead.                                                      |
| `/api/outreach/import`                   | POST      | Import one batch of up to 50 rows (and at most 24 KiB of JSON).                                                         |
| `/api/outreach/leads/{id}/email/preview` | POST      | Build the exact email (from, to, reply-to, subject, full text) without sending.                                         |
| `/api/outreach/leads/{id}/email`         | POST      | Send that email to the lead and log it → `201` with the log entry and the updated lead.                                 |
| `/api/outreach/waitlist`                 | GET       | List waitlist sign-ups (newest first).                                                                                  |
| `/api/outreach/waitlist/{id}`            | PATCH     | Update an entry's status, outcome or notes.                                                                             |
| `/api/outreach/waitlist/{id}`            | DELETE    | Delete an entry → `200` `{ ok: true }`. A copied lead is kept.                                                          |
| `/api/outreach/waitlist/{id}/promote`    | POST      | Copy an entry to the outreach leads → `201` with `created: true`, or `200` with the existing lead and `created: false`. |
| `/api/outreach/analytics/report`         | GET       | Page-view totals (admin role); optional `site` (`all`, `main`, `blog`), `from`, `to` (`YYYY-MM-DD`).                    |
| `/api/unsubscribe?t=<token>`             | GET, POST | Public unsubscribe page (no sign-in). GET asks to confirm; POST marks the lead do not contact.                          |

The Functions routes live under `outreach/...` because the Functions host reserves the `admin` prefix.
The analytics report includes `windows` (`last7`, `last30`, `allTime`), `days[].imported`, `cities`,
`aiReferrers`, `posts`, `referrersSince` and `baseline` (see [`api/src/shared/analytics.ts`](../api/src/shared/analytics.ts)).
The shared request and response shapes are in [`api/src/shared/outreach.ts`](../api/src/shared/outreach.ts). The API parses request bodies through valibot
schemas in [`api/src/shared/schemas.ts`](../api/src/shared/schemas.ts) (API only; the JSON body of a CSV import is
checked for a `leads` array); the field rules stay in `outreach.ts`.

API status codes: `200` list/update/import, `201` create, `204` delete, `400` validation errors or malformed
JSON, `401` signed out, `403` signed in without the `admin` role, `404` lead not found, `405` method not allowed, `413` body over 32 KiB, `415` body not
`application/json` (this blocks cross-site form posts), `500` storage error (including an import batch that
could not be saved, which stores none of its rows). The email routes add `409`
`recently_emailed` (the lead was emailed in the last 14 days and the send was not confirmed), `422`
`do_not_contact` or `no_email`, `429` `busy` (Azure throttled the send), `502` `send_failed` (Azure did not
accept it; nothing is logged) and `503` `email_not_configured` (an outreach email setting is missing). Every outreach response carries
`Cache-Control: no-store`, and logs hold no names, emails or notes.

The waitlist routes need the same `admin` role. Their shapes are in
[`api/src/shared/waitlist.ts`](../api/src/shared/waitlist.ts). They answer `404` for an unknown entry, and
`503` when storage is not configured: they need only `STORAGE_CONNECTION_STRING`.

## Tables

The waitlist has its own `waitlist` table in the same Storage account, also created on first use (see
[waitlist.md](waitlist.md)). Both outreach tables live in the Storage account the contact form already uses (`STORAGE_CONNECTION_STRING`); the API
creates them on first use. Proposal emails add one Azure resource and some app settings; see
[Proposal emails](#proposal-emails).

| Table                | PartitionKey | RowKey                | Holds                              |
| -------------------- | ------------ | --------------------- | ---------------------------------- |
| `outreachleads`      | `lead`       | lead id (UUID)        | One entity per lead.               |
| `outreachactivities` | lead id      | `<YYYY-MM-DD>_<UUID>` | One entity per outreach log entry. |

An import batch (up to 50 leads) is one Table Storage transaction. Deleting a lead removes its log entries in
transactions of up to 100 and the lead row last, so a delete that fails partway can be run again. Writes that
span both tables, or an outreach table and the waitlist, are not atomic: adding or sending an outreach entry
and then updating the lead, unsubscribing (lead status, then note), and copying a waitlist entry to the leads.

## CSV columns

The first row must be a header row. Header names are matched case-insensitively; any of these names work:

| Field                   | Accepted headers                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| organization (required) | `organization`, `organisation`, `org`, `ministry`, `company`, `name`                                |
| type                    | `type`, `lead type`, `category`                                                                     |
| contactName             | `contact`, `contact name`, `contactname`, `contact person`                                          |
| email                   | `email`, `e-mail`, `email address`                                                                  |
| website                 | `website`, `url`, `site`, `web`                                                                     |
| country                 | `country`, `location`                                                                               |
| status                  | `status`, `stage`                                                                                   |
| notes                   | `notes`, `note`, `comments`                                                                         |
| lastContactedAt         | `last contacted`, `last contact`, `last contacted at`, `lastcontactedat`                            |
| nextFollowUpAt          | `next follow-up`, `next follow up`, `follow up`, `follow-up`, `next follow-up at`, `nextfollowupat` |
| source                  | `source`, `lead source`                                                                             |

- Type and status accept their key or label in any case (for example `Do not contact`); a blank type uses
  the default type picked on the page, a blank status becomes `new`.
- Dates must be `YYYY-MM-DD`. A bare domain in the website column gets an `https://` prefix. Emails are
  stored lowercase.
- A row is skipped as a duplicate when its email matches an existing lead (or an earlier row), or, when it
  has no email, when its organization and website both match.
- Save each spreadsheet as CSV (UTF-8) before importing. Quoted cells, embedded line breaks and a BOM are
  handled.

## Proposal emails

**Writing and sending.** On a lead, **Write email** opens the composer:

1. Pick a template: a first email for each kind of lead (Ministry, Business, Nonprofit, Partner firm),
   Follow-up, Proposal or Blank. The composer opens on the first email for the lead's type, on Follow-up
   once the lead is `contacted`, and on Proposal at the `proposal` stage. Templates fill in the contact
   name (or "<organization> team"), the organization and the lead's `Opener:` line from its notes, if it
   has one. The Proposal template asks for the proposal link until one is given.
2. Edit the subject and message, and add an optional proposal link (`https://` only).
3. Press **Preview**. The page shows From, To, Reply-to, Subject and the designed email exactly as it will
   be sent, including the footer, with the plain-text version under it. Changing any field clears the preview, so you always send what you saw.
4. If the lead was emailed in the last 14 days, the page says when and you must tick **Send anyway**.
5. Press **Send to <address>**. The email goes to that lead only. On success an outreach entry of kind
   email is added with the subject (and proposal link), the lead's last contacted date is set, and a `new`
   lead moves to `contacted`. If Azure does not accept the email, nothing is logged and the page says so.

**What every email carries.** A designed HTML version (real paragraphs, `- ` lines
as bullets, `https://` links, the proposal link as a button, no images) and a plain-text version, the sender's display
name and address from `OUTREACH_MAIL_FROM`, Reply-To `OUTREACH_REPLY_TO`, and a footer with the sender name,
`King David Consulting LLC · kingdavidconsulting.com`, the postal address from `OUTREACH_POSTAL_ADDRESS`, and
an unsubscribe link. The company name always reads `King David Consulting LLC`: wherever a subject or
message says "King David Consulting" without LLC, LLC is added when the email is built. When the display
name is "Maxim at King David Consulting LLC", the signature shows "Maxim" and then the company, so the name
isn't repeated. The `List-Unsubscribe` and `List-Unsubscribe-Post` headers let mail apps show their own
unsubscribe button. There is no tracking, no bulk send and no scheduled send.

**Unsubscribe.** The link is `/api/unsubscribe?t=<token>`, where the token is an HMAC of the lead id with
`UNSUBSCRIBE_SECRET`. Opening it shows a confirm page; confirming (or a mail app's one-click unsubscribe)
sets the lead to do not contact and adds a note "Unsubscribed by recipient" to its log. After that the admin
will not email the lead. Invalid tokens show the same done page and change nothing. The page is not indexed.

**Settings.** The API reads these Static Web App app settings. While any of the first five is missing,
Preview and Send answer "not set up" and nothing is sent.

| Setting                   | Set by                                                                  | Holds                                                                     |
| ------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `OUTREACH_MAIL_FROM`      | Infrastructure workflow, from the `OUTREACH_SENDER_USERNAME` secret     | The sender address on the email domain.                                   |
| `OUTREACH_SENDER_NAME`    | Infrastructure workflow, from the `OUTREACH_SENDER_DISPLAY_NAME` secret | The sender's display name and footer name.                                |
| `OUTREACH_REPLY_TO`       | Infrastructure workflow, from the `OUTREACH_REPLY_TO` secret            | Where replies go.                                                         |
| `OUTREACH_POSTAL_ADDRESS` | Infrastructure workflow, from the `OUTREACH_POSTAL_ADDRESS` secret      | The postal address in the footer.                                         |
| `UNSUBSCRIBE_SECRET`      | Infrastructure workflow, generated once (never overwritten)             | Signs unsubscribe links. Rotating it breaks links already sent.           |
| `SITE_ORIGIN`             | optional                                                                | Origin for unsubscribe links (default `https://kingdavidconsulting.com`). |

The sender, reply-to and postal details live only in production environment secrets, never in this public
repository, and the workflow masks them in its logs.

**Azure resource.** `infra/main.bicep` adds a sender username on the email domain
(`Microsoft.Communication/emailServices/domains/senderUsernames`) when the `OUTREACH_SENDER_USERNAME`
secret is set. The domain's built-in `DoNotReply` sender, used by the contact form, is unchanged.

## Claude connector (add leads from Claude)

Claude can read and add leads directly, so a lead list no longer has to go through a spreadsheet. The
connector is an MCP server that runs on its own small Function App; Claude signs in to it through the site.

- **What Claude can do:** `find_leads` (search by organization, contact, email, website, country or notes,
  with an optional status), `get_lead` (one lead with its latest activity), `add_leads` (up to 50 per call,
  `source` defaults to `Claude`, duplicates skipped exactly as in the CSV import) and `add_note` (a note in
  the lead's activity log; it does not count as contact). **No lead tool sends email, edits a lead's details or
  deletes anything.** Proposal emails are still sent only from the admin, after a preview. An `add_leads`
  batch is saved all or nothing; if it cannot be saved, the tool returns an error and no lead is added.
- **Blog tools:** the same connector, with the same sign-in and `leads` scope, edits the blog through pull
  requests: `list_posts`, `get_post`, `draft_post`, `add_post_image` and `publish_post` (merges the post's pull
  request once every check has succeeded, then removes its branch; it refuses changes outside `blog/content/` and changed symlinks, submodules or other non-file entries,
  and updates a branch that is behind `master` so you can publish again after the checks). They work through a GitHub App and need the
  Function App settings `GITHUB_APP_ID`, `GITHUB_APP_INSTALLATION_ID`, `GITHUB_APP_PRIVATE_KEY`,
  `GITHUB_REPO_OWNER` and `GITHUB_REPO_NAME`; while any is empty, they answer that blog publishing is not set
  up. See [`connector/README.md`](../connector/README.md) for the tools and settings, and
  [blog-self-hosting.md](blog-self-hosting.md) for the owner setup.
- **Where it runs:** the Function App `func-mcp-<suffix>` (Flex Consumption, Linux, Node 22) from
  [`infra/mcp-connector.bicep`](../infra/mcp-connector.bicep). The Deploy workflow creates it on the first
  deploy after this change and updates it on every deploy after that (see `deploy.yml`). Its URL, ending in
  `/mcp`, is in the Deploy run's summary. It reuses the existing storage account: the lead tables, an
  `mcpauth` table for sign-in state, and a private `mcp-deploy` blob container for its code. Its code is
  `api/src/mcp/`; [`connector/`](../connector) holds its `host.json` and `package.json`.
- **How Claude signs in (OAuth 2.1):** the site is the authorization server.
  `/.well-known/oauth-authorization-server` (a static file) lists `/api/oauth/register`,
  `/api/oauth/authorize` and `/api/oauth/token`. Registration accepts only Claude's callback
  (`https://claude.ai/api/mcp/auth_callback` or `https://claude.com/...`) and loopback
  `http://localhost/callback` or `http://127.0.0.1/callback` on any port (Claude Code). `authorize` sends a
  signed-out visitor to Microsoft sign-in and back, refuses anyone without the `admin` role, and shows a
  consent page (Allow or Cancel) that can't be framed. PKCE S256 is required; codes last 5 minutes and work
  once; access tokens last 1 hour; refresh tokens last 30 days and change on every use. Only scrypt hashes
  of codes and tokens are stored. Tokens are issued only for the URL in the site setting `MCP_RESOURCE_URL`,
  which the Deploy workflow sets; until it is set, `authorize` answers that the connector is not set up.
- **Why the Function App is safe on its own:** it is not linked to the Static Web App and never reads
  `x-ms-client-principal`; every call needs a Bearer token from the site's sign-in, checked against the
  `mcpauth` table. Without one it answers `401` with `WWW-Authenticate` pointing at
  `/.well-known/oauth-protected-resource/mcp`.
- **Cutting off access:** removing your `admin` role stops new connections. To end existing ones at once,
  delete the rows in the `mcpauth` table (Azure portal → storage account → Storage browser → Tables);
  Claude then has to connect again.

## How access is enforced

Access is checked twice: by Static Web Apps before a request reaches the page or the API, and again by the
API itself.

1. **`staticwebapp.config.json`** (copied into `app/dist` at build time):
   - The routes `/api/outreach/*` (including the email routes), `/admin` and `/admin/*` have `allowedRoles: ["admin"]` and the headers
     `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow`. They come before the general `/api/*`
     route, because Static Web Apps uses the first route that matches.
   - `/.auth/login/github` and `/.auth/login/twitter` return `404`, so the only way to sign in is with a
     Microsoft account (`/.auth/login/aad`).
   - `responseOverrides["401"]` redirects with `302` to
     `/.auth/login/aad?post_login_redirect_uri=/admin`, so a signed-out visitor to `/admin` lands on Microsoft
     sign-in and comes back to the admin page.
   - A signed-in account without the `admin` role gets the platform's default `403` page (not overridden).
   - The test [`app/src/test/swaConfig.test.ts`](../app/src/test/swaConfig.test.ts) guards these settings.
2. **The API** decodes the `x-ms-client-principal` header that Static Web Apps adds and rejects requests
   without it (`401`) or without the `admin` role (`403`), so the functions stay closed even if a route rule
   is changed by mistake. The API can trust this header only because it runs as the Static Web Apps
   managed API (see `.github/workflows/deploy.yml`); a separately linked Function App would let callers
   forge it, so do not link one without adding its own authentication.

**The 401 redirect applies site-wide, including API calls.** When the sign-in session has expired, a
`fetch` to `/api/outreach/*` does not get a `401` JSON body: Static Web Apps answers with a `302` to the
sign-in page, which then redirects to Microsoft's sign-in on another origin. The admin client sends its
requests with `redirect: 'manual'`, so it sees an `opaqueredirect` response (or a network `TypeError`, or a
plain `401` from the API itself) and treats all three as "signed out": it moves the whole page to
`/.auth/login/aad?post_login_redirect_uri=/admin` instead of showing an error. To avoid a sign-in loop, it
redirects at most once per 2 minutes (recorded in `sessionStorage` under `kdc.admin.loginRedirectAt`);
otherwise the page shows "Your session could not be confirmed. Sign in again." with a link, and hides
"Signed in as". Any successful admin API response clears the record, so a later expiry redirects again. If
the browser blocks `sessionStorage`, the time is kept in memory and also passed through sign-in as a
`?signin=<timestamp>` marker on the return address, which the page removes on arrival. Today only the
admin routes require a role, so public pages never produce a `401`.

## Owner steps (one time)

1. **Merge the pull request.** Merging to `master` runs the Deploy workflow, which deploys to production.
   Nothing is deployed before that.
2. **Invite your Microsoft account with the `admin` role.** In the Azure portal, open the Static Web App →
   **Role management** → **Invite**:
   - Authorization provider: **Microsoft** (Azure Active Directory / Entra ID).
   - Invitee details: the email address of the Microsoft account you will sign in with.
   - Domain: the production domain (`kingdavidconsulting.com`).
   - Role: `admin` (exactly this, lowercase).
   - Invitation expiration: as you like (the link only needs to be used once).

   Open the generated invitation link in your browser and sign in with that Microsoft account to accept it.
   The role is assigned to that account on that domain.

3. **Check the page.** Open `https://kingdavidconsulting.com/admin`. You should be sent to Microsoft sign-in
   and then back to the admin page, with your account shown in the header. A different account (or a
   private window signed in with another account) should get the `403` page.
4. **Import your lists.** Save each lead spreadsheet as CSV and use the import on the page.
5. **Turn on proposal emails.** In GitHub, open Settings → Environments → `production` and add four secrets:
   `OUTREACH_SENDER_USERNAME` (the part of the sender address before `@`), `OUTREACH_SENDER_DISPLAY_NAME`
   (for example `Maxim at King David Consulting LLC`),
   `OUTREACH_REPLY_TO` and `OUTREACH_POSTAL_ADDRESS`. Then run the `Infrastructure` workflow (Actions →
   Infrastructure → Run workflow on `master`). It creates the sender on the email domain and sets the app
   settings; its summary lists any setting that is still missing. Send yourself a test email from a lead
   with your own address before emailing anyone else.
6. **Connect Claude.** After the next Deploy run, copy the connector URL (ending in `/mcp`) from the run's
   summary. In Claude, open Settings → Connectors → Add custom connector, paste the URL and connect. Sign in
   with the Microsoft account that has the `admin` role and choose **Allow**. The Deploy workflow uses the
   same production secrets as the Infrastructure workflow (`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`,
   `AZURE_SUBSCRIPTION_ID`), and its Azure identity needs to be able to create a Function App in the
   resource group (Contributor on the group is enough).

The admin itself uses the existing `STORAGE_CONNECTION_STRING`, and Static Web Apps' built-in Microsoft
sign-in needs no app registration. To remove someone's access, delete
their entry under Role management (or change its role).
