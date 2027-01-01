# ADR 0001: Architecture style

- Status: proposed
- Date: 2026-12-25
- Hosting: functions (Azure Static Web Apps with a managed Functions API, plus a separate Functions app for the MCP lead connector and a second Static Web App for the blog)

## Context

A small consulting site run by one owner. Four deployable packages share one repository:

- `app/` — React (Vite) marketing site and the lead-outreach admin UI, served by Static Web Apps.
- `api/` — Azure Functions: contact form, anti-spam, OAuth and outreach handlers, backed by Azure Table Storage and a mailer. It also builds the MCP lead-connector server (`src/mcp`).
- `connector/` — deployment wrapper for the built MCP server (`dist/mcp/main.js`); no source of its own.
- `blog/` — static generator for the tech blog (Markdown posts, no React), served by its own Static Web App.

Traffic is low and ownership is single-person. Nothing argues for more services than the hosting already requires.

## Decision

Keep a **modular monolith per deployable**: one `api` package with internal layers and one `app` package, sharing a single typed contract (`api/src/shared`). Rejected: splitting `api` into one Functions app per concern (more deploys and cold starts with no scaling or ownership benefit). Revisit if outreach gains its own owner or needs its own scaling.

## Bounded contexts

| Context   | Responsibility                                                          | Public API (the only thing others may use)                |
| --------- | ----------------------------------------------------------------------- | --------------------------------------------------------- |
| Contact   | Contact form intake, spam checks, challenge/nonces, rate limiting, mail | `api/src/shared/contract.ts`, `api/src/shared/schemas.ts` |
| Outreach  | Lead records, email composing, OAuth-protected admin and MCP access     | `api/src/shared/outreach.ts`                              |
| Site      | Public pages and admin UI                                               | none (leaf client)                                        |
| Analytics | Cookieless page-view hits and reports; consumers: app, api, blog        | `api/src/shared/analytics.ts`                             |
| Blog      | Post format, validation and publishing paths; consumers: api, blog      | `api/src/shared/blogPost.ts`                              |
| Waitlist  | Sign-up contract, validation and scoring; consumers: app, api           | `api/src/shared/waitlist.ts`                              |

## Allowed dependencies

- `api/src/index.ts`, `api/src/mcp` (interfaces) -> `api/src/lib` (application) -> `api/src/shared` (domain)
- `api/src/shared` imports nothing from `lib`, `mcp` or the entry point
- `api/src/lib` uses Azure SDK **types only**; runtime SDK clients are created in the entry points
- `app/src` (interfaces) -> `api/src/shared` only; never any other `api` path
- `blog/` (interfaces) -> `api/src/shared` only; never any other `api` path
- No circular imports anywhere; every import resolves

Everything not listed is forbidden.

## Fitness functions

| Rule                                                                                       | Tool                                | Config path                                                        |
| ------------------------------------------------------------------------------------------ | ----------------------------------- | ------------------------------------------------------------------ |
| No cycles; shared imports no lib/mcp/entry point; lib uses SDK types only; imports resolve | dependency-cruiser (`npm run arch`) | `api/.dependency-cruiser.cjs`                                      |
| App imports only the api shared contract; no cycles                                        | dependency-cruiser (`npm run arch`) | `app/.dependency-cruiser.cjs`                                      |
| Lint, format, types                                                                        | ESLint, Prettier, `tsc`             | `api/eslint.config.js`, `app/eslint.config.js`, `.prettierrc.json` |
| Dead code                                                                                  | knip (`npm run deadcode`)           | `knip.json` (root; workspaces `.`, `app`, `api`, `blog`)           |
| Layer placement, directory naming, test location                                           | software-design layout unit         | `design/layout.txt`                                                |

All per-package checks run in CI (`.github/workflows/ci.yml`).

## Consequences

- The shared contract is the only coupling between `api` and its clients: `app` and `blog` import only `api/src/shared`. Changing it is a deliberate, cross-package change.
- The software-design TypeScript adapter runs from the repository root, whose `package.json` only has a `deadcode` script, so its lint/type/dependency checks do not run here; the per-package scripts and CI above are the enforcement. Only the layout unit uses `design/layout.txt`.
- Follow-up: decide whether a root workspace `package.json` is worth adding so the gate can run the per-package tools.
