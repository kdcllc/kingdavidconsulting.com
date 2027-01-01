# Agent Kit waitlist

`/agent-kit` presents the Agent Kit offers (pricing is shared on the call) and a waitlist sign-up form. `/waitlist` and `/waitlist.md` 301 to `/agent-kit` and `/agent-kit.md`. The privacy notice is at `/privacy`; it covers the whole site, and requests go through `/contact?topic=privacy` or by post.

## Questions and scoring

The shared contract is `api/src/shared/waitlist.ts`. The form asks for name, work email, the questions below and consent to be contacted. Start date and budget are optional; everything else is required.

| Question | Option | Points |
| --- | --- | --- |
| What kind of organization are you? | Business (1–50 people) | 2 |
| | Business (51–500) | 3 |
| | Business (500+) | 3 |
| | Ministry or nonprofit | 1 (also tags the entry `ministry`) |
| | Independent developer | 0 |
| Where are you with AI coding agents today? | Not using them yet | 0 |
| | Individuals experimenting | 1 |
| | Team uses them without shared rules | 3 |
| | Agents in CI or production | 3 |
| Which tools does your team use? (several allowed) | Azure | 1 |
| | Claude Code, Cursor, GitHub Copilot, OpenAI Codex, Other | 0 |
| What would help most? | Adoption Sprint, Ongoing team support, Custom FDE project | 2 |
| | Workshop or training, Just exploring | 0 |
| What do you want agents to deliver in the next 90 days? | Free text, up to 300 characters | not scored |
| When would you like to start? | This month, This quarter | 2 |
| | Later | 0 |
| What budget range fits? | Under $2.5k, $2.5k–$7.5k, $7.5k–$15k, $15k+, Not sure | not scored |

An email address that is not from a free mail provider adds 1 point. The total sets the tier: `hot` is 7 or more, `warm` is 4 to 6, `cool` is 3 or less.

The form also records the `ref`, `utm_source` and `utm_campaign` query parameters from the link the visitor followed, including links whose separators were left as `&amp;`.

## Sign-up API

`POST /api/waitlist` is anonymous and always answers JSON; send a JSON body. It uses the same quick-check challenge as the contact form (`GET /api/challenge`).

1. A filled honeypot field gets a silent `200`; nothing is stored or sent.
2. Each IP has a limit of 5 requests per hour, counted in the shared `ratelimits` table under keys starting `w:` (the IP is hashed with `IP_HASH_SALT`). Over the limit is `429`.
3. Invalid fields or a failed challenge are `400` with field errors.
4. The entry is stored in the Table Storage table `waitlist`, created at runtime. The row key is a SHA-256 hash of the normalized email, so signing up again updates the same row, raises its submission count and keeps the status, outcome and notes. If two first sign-ups from one address arrive at the same time, the second counts as a repeat.
5. A storage failure is `500`.

A body over 32 KiB gets `413`.

## Emails

Mail goes through the Azure Communication Services client. A mail failure never loses the stored entry.

- The visitor gets a confirmation on the first sign-up only (concurrent duplicates get one confirmation). After an entry is deleted, a later sign-up from the same address creates a new entry and sends a new confirmation. It contains no text the visitor typed. It is sent from `OUTREACH_MAIL_FROM` (else `MAIL_FROM`), with reply-to `OUTREACH_REPLY_TO` (else `CONTACT_TO`), and carries a link to `/privacy` and the postal address.
- The owner gets an alert at `CONTACT_TO` on every submission, with the score, tier and answers.

If `ACS_CONNECTION_STRING`, `MAIL_FROM` or `CONTACT_TO` is missing, entries are stored and no mail is sent.

There are no automated follow-up emails for any tier. Follow up by hand.

## Reviewing entries

Sign in to `/admin` with the `admin` role and open the **Waitlist** tab:

- Counts per tier and of ministry entries.
- Filters for tier, status and ministry only, and a search over name, email and goal.
- Select an entry to see every answer and edit its status (`New`, `Contacted`, `Call booked`, `Closed`), outcome (`Pilot`, `Retainer`, `Not now`) and notes.
- **Export CSV** downloads the filtered entries as `waitlist-YYYY-MM-DD.csv`.
- **Copy to outreach leads** creates an outreach lead with source `waitlist`, or links to an existing lead with the same email. Creating a lead moves a `New` entry to `Contacted`. The leads list reloads after the copy.
- **Delete** asks you to confirm on the page, then removes the entry permanently. An outreach lead copied from it is kept.

Retention is manual: nothing purges waitlist entries automatically. The privacy notice promises deletion 24 months after our last contact (unless the law requires longer), so the owner deletes entries whose last contact was more than 24 months ago with **Delete** in the Waitlist tab.

The tab uses these routes, covered by the `/api/outreach/*` admin rule (see [outreach-admin.md](outreach-admin.md)):

| Route | Purpose |
| --- | --- |
| `GET /api/outreach/waitlist` | List entries, newest first |
| `PATCH /api/outreach/waitlist/{id}` | Update status, outcome or notes (`400` invalid id) |
| `POST /api/outreach/waitlist/{id}/promote` | Copy to outreach leads (`201` created, `200` existing lead, `400` invalid id) |
| `DELETE /api/outreach/waitlist/{id}` | Delete an entry (`200` `{ ok: true }`, `400` invalid id, `404` unknown entry, `503` storage not configured, `500` storage error) |

## App settings

The waitlist needs no new settings or infrastructure.

| Setting | Use |
| --- | --- |
| `STORAGE_CONNECTION_STRING`, `IP_HASH_SALT`, `CHALLENGE_SECRET` | Required. A missing one makes `POST /api/waitlist` return `500`. The admin routes need only `STORAGE_CONNECTION_STRING` |
| `ACS_CONNECTION_STRING`, `MAIL_FROM`, `CONTACT_TO` | Needed for mail |
| `OUTREACH_MAIL_FROM`, `OUTREACH_REPLY_TO`, `OUTREACH_POSTAL_ADDRESS` | Optional overrides for the confirmation email |
| `SITE_ORIGIN` | Optional; base of the confirmation email's `/privacy` link (default `https://kingdavidconsulting.com`) |

## Local end-to-end test

```bash
npm --prefix app run e2e
```

Playwright builds the site and the blog, serves `app/dist` on port 4318 and `blog/dist` on port 4319 (`analytics-beacon.spec.ts` maps the production hosts to these two servers), and runs `app/e2e/` in a desktop and a Pixel 7 viewport, with the API mocked, including `admin-waitlist.spec.ts` (admin delete and the sign-in loop guard). It runs locally only, not in CI.
