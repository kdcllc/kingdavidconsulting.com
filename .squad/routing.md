# Work Routing

How to decide who handles what.

## Routing Table

| Work Type | Route To | Examples |
|-----------|----------|----------|
| Offer strategy & scope | Rusty | Service packaging, priorities, information architecture, trade-offs |
| Frontend UX & conversion | Livingston | Landing pages, React components, CTA flow, responsiveness |
| Messaging, content & SEO | Saul | Headlines, proof points, service copy, metadata, page structure |
| Azure migration credibility & technical implementation | Basher | Technical trust signals, service detail sections, forms, integrations |
| Code review | Rusty | Review PRs, check quality, suggest improvements |
| Testing | Yen | Write tests, find edge cases, verify fixes |
| Scope & priorities | Rusty | What to build next, trade-offs, decisions |
| Session logging | Scribe | Automatic — never needs routing |

## Issue Routing

| Label | Action | Who |
|-------|--------|-----|
| `squad` | Triage: analyze issue, assign `squad:{member}` label | Rusty |
| `squad:rusty` | Pick up leadership, review, or architecture work | Rusty |
| `squad:livingston` | Pick up frontend and UX work | Livingston |
| `squad:saul` | Pick up content, SEO, and messaging work | Saul |
| `squad:basher` | Pick up Azure and technical implementation work | Basher |
| `squad:yen` | Pick up QA, testing, and verification work | Yen |

### How Issue Assignment Works

1. When a GitHub issue gets the `squad` label, the **Lead** triages it — analyzing content, assigning the right `squad:{member}` label, and commenting with triage notes.
2. When a `squad:{member}` label is applied, that member picks up the issue in their next session.
3. Members can reassign by removing their label and adding another member's label.
4. The `squad` label is the "inbox" — untriaged issues waiting for Lead review.

## Rules

1. **Eager by default** — spawn all agents who could usefully start work, including anticipatory downstream work.
2. **Scribe always runs** after substantial work, always as `mode: "background"`. Never blocks.
3. **Quick facts → coordinator answers directly.** Don't spawn an agent for "what port does the server run on?"
4. **When two agents could handle it**, pick the one whose domain is the primary concern.
5. **"Team, ..." → fan-out.** Spawn all relevant agents in parallel as `mode: "background"`.
6. **Anticipate downstream work.** If a feature is being built, spawn the tester to write test cases from requirements simultaneously.
7. **Issue-labeled work** — when a `squad:{member}` label is applied to an issue, route to that member. The Lead handles all `squad` (base label) triage.
