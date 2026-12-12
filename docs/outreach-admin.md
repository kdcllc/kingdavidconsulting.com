# Outreach admin (`/admin`)

`/admin` is a private page where the owner keeps one list of outreach leads (Messianic ministries,
nonprofits, businesses and partners) with their status, notes, last contact and next follow-up, and a
dated outreach log for each lead. Only a Microsoft account invited with the custom role `admin` can open
the page or call its API. This page describes the feature, how access is enforced, and the one-time owner
steps. Deployment in general is covered in [deployment.md](deployment.md); the contact form, which shares
the storage account, in [contact-setup.md](contact-setup.md).

## What the admin does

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
- **CSV import**: upload a `.csv` file and pick a default type for rows without one. Rows are validated,
  sent to the API in batches one after another, and the page shows how many were created, skipped as
  duplicates, and rejected (with the CSV line number and the field errors).
- **CSV export**: downloads `outreach-leads-YYYY-MM-DD.csv` of the currently filtered list. Cells that start
  with `=`, `+`, `-`, `@`, a tab or a carriage return are prefixed with `'` so spreadsheet apps do not run
  them as formulas. Importing an exported file keeps that `'` in the stored value.
- **Email action (mailto rule)**: the admin never sends email. The Email action is a plain `mailto:` link
  that opens a draft in the owner's own mail app. It is hidden or disabled when the lead has no email or its
  status is do not contact. Log the email afterwards as an outreach entry.
- The page shows the signed-in account (from `/.auth/me`) and a Sign out link
  (`/.auth/logout?post_logout_redirect_uri=/`).
- The page is never indexed: it is served with a `noindex` head and the `X-Robots-Tag: noindex, nofollow`
  header, it is not in the sitemap, the llms files or the markdown copies, and Microsoft Clarity does not
  record it.

## Routes

| Path | Method | Purpose |
|------|--------|---------|
| `/admin` (and `/admin/*`) | GET | The admin page. |
| `/api/outreach/leads` | GET | List leads (newest update first). |
| `/api/outreach/leads` | POST | Create a lead → `201`. |
| `/api/outreach/leads/{id}` | PUT | Update a lead. |
| `/api/outreach/leads/{id}` | DELETE | Delete a lead and its outreach log → `204`. |
| `/api/outreach/leads/{id}/activities` | GET | List a lead's outreach log (newest first). |
| `/api/outreach/leads/{id}/activities` | POST | Add an outreach entry → `201` with the entry and the updated lead. |
| `/api/outreach/import` | POST | Import one batch of up to 50 rows (and at most 24 KiB of JSON). |

The Functions routes live under `outreach/...` because the Functions host reserves the `admin` prefix.
The shared request and response shapes are in [`api/src/shared/outreach.ts`](../api/src/shared/outreach.ts).

API status codes: `200` list/update/import, `201` create, `204` delete, `400` validation errors or malformed
JSON, `401` signed out, `403` signed in without the `admin` role, `404` lead not found, `405` method not allowed, `413` body over 32 KiB, `415` body not
`application/json` (this blocks cross-site form posts), `500` storage error. Every outreach response carries
`Cache-Control: no-store`, and logs hold no names, emails or notes.

## Tables

Both tables live in the Storage account the contact form already uses (`STORAGE_CONNECTION_STRING`); the API
creates them on first use. No new Azure resource, Bicep change or app setting is needed.

| Table | PartitionKey | RowKey | Holds |
|-------|--------------|--------|-------|
| `outreachleads` | `lead` | lead id (UUID) | One entity per lead. |
| `outreachactivities` | lead id | `<YYYY-MM-DD>_<UUID>` | One entity per outreach log entry. |

## CSV columns

The first row must be a header row. Header names are matched case-insensitively; any of these names work:

| Field | Accepted headers |
|-------|------------------|
| organization (required) | `organization`, `organisation`, `org`, `ministry`, `company`, `name` |
| type | `type`, `lead type`, `category` |
| contactName | `contact`, `contact name`, `contactname`, `contact person` |
| email | `email`, `e-mail`, `email address` |
| website | `website`, `url`, `site`, `web` |
| country | `country`, `location` |
| status | `status`, `stage` |
| notes | `notes`, `note`, `comments` |
| lastContactedAt | `last contacted`, `last contact`, `last contacted at`, `lastcontactedat` |
| nextFollowUpAt | `next follow-up`, `next follow up`, `follow up`, `follow-up`, `next follow-up at`, `nextfollowupat` |
| source | `source`, `lead source` |

- Type and status accept their key or label in any case (for example `Do not contact`); a blank type uses
  the default type picked on the page, a blank status becomes `new`.
- Dates must be `YYYY-MM-DD`. A bare domain in the website column gets an `https://` prefix. Emails are
  stored lowercase.
- A row is skipped as a duplicate when its email matches an existing lead (or an earlier row), or, when it
  has no email, when its organization and website both match.
- Save each spreadsheet as CSV (UTF-8) before importing. Quoted cells, embedded line breaks and a BOM are
  handled.

## How access is enforced

Access is checked twice: by Static Web Apps before a request reaches the page or the API, and again by the
API itself.

1. **`staticwebapp.config.json`** (copied into `app/dist` at build time):
   - The routes `/api/outreach/*`, `/admin` and `/admin/*` have `allowedRoles: ["admin"]` and the headers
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
`/.auth/login/aad?post_login_redirect_uri=/admin` instead of showing an error. Today only the admin routes
require a role, so public pages never produce a `401`.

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

No new secrets or application settings are needed: the admin uses the existing `STORAGE_CONNECTION_STRING`,
and Static Web Apps' built-in Microsoft sign-in needs no app registration. To remove someone's access, delete
their entry under Role management (or change its role).
