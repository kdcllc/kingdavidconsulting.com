# Project Context

- **Owner:** kdcllc
- **Project:** kingdavidconsulting.com
- **Stack:** React 19, TypeScript, Vite, Azure Static Web Apps, Bicep
- **Created:** 2026-04-17

## Learnings

- Quality for this project includes conversion clarity, trust signals, and functional correctness.
- QA should check business messaging and UX flow in addition to code behavior.
- 2026-04-22: The 3-step AI readiness story now spans `app/src/components/Hero.tsx`, `Services.tsx`, `DeliveryProcess.tsx`, `Projects.tsx`, `CaseStudies.tsx`, `Contact.tsx`, and route wiring in `app/src/App.tsx`.
- 2026-04-22: Buyer-facing contact copy should stay outcome-first; explaining Microsoft Forms embed mechanics or asking visitors to manually encode their step creates avoidable conversion friction.
- 2026-04-22: Frontend validation for this repo remains `cd app && npm run lint && npm run build`; preview review was done against the built Vite app.
- 2026-04-22: External lead-capture copy must match the real form schema. If the page says buyers can select a readiness step, the embedded form has to include that field or the promise becomes a trust leak.
- 2026-04-22: The live Microsoft Form at `https://forms.office.com/r/C38Zc6EskR` currently exposes only `Full Name`, `Email`, `Company Name`, and `How Can We Help?`, so readiness-step capture is still implied in site copy rather than actually collected.

## Team Updates (2026-04-17)

### From Rusty (Strategy)
Site strategy audit: 13 improvements in 3 tiers. Trust signals 60→85/100, Azure underemphasis, conversion friction. Quick wins (Tier 1): mid-page CTA, About quantification, testimonials, hero rewrite.

### From Livingston (Frontend)
Site upgrade delivered and approved for production. PageHero, CtaSection, DeliveryProcess, mobile nav, CTA consolidation, tablet breakpoints (768-1024px), form UX with privacy notice and fallback. Build ✅, lint ✅.

### From Saul (Content)
10 messaging/SEO priorities: hero rewrite (outcome), Azure service card, ROI language, sitemap fix (hash→routes), certifications, commercial case study, mid-funnel CTA, meta tags, schema, landing pages. +30-50% organic, +20-30% conversion expected.

### From Basher (Technical)
Technical credibility audit: 60/100 current, 82/100 target. Critical gaps: security/compliance certifications, delivery methodology, case study credentials, reference architecture, technology stack transparency. 4-phase roadmap: weeks 1-2 (delivery+compliance), 2-4 (architecture+stack), 4-8 (SEO+clients), ongoing (blog+thought leadership).

### From Saul (Content)
Repo proof selection delivered. 7 repos identified and prioritized. CaseStudies.tsx and Projects.tsx updated. Claims tied to visible public repo evidence: Fabric MCP (Moedim.Mcp.Fabric), Copilot SDK A2A (copilot-sdk-agents), Foundry scaffolding (hosted-agent-with-skills), ACA sessions (Moedim.ACA.Sessions), Key Vault (Moedim.AzureVault), managed identity (AppAuthentication), ASP.NET modernization (Bet.Extensions.Legacy).

### From Basher (Technical)
Repo proof delivered. CaseStudies.tsx and Projects.tsx updated. Case studies: Moedim.Mcp.Fabric, hosted-agent-with-skills, Moedim.AzureVault, Bet.Extensions.Legacy. Projects grid: same plus Moedim.ACA.Sessions, AppAuthentication. Build ✅, lint ✅, production-ready.

## Learnings (2026-04-17, continued)

### README Squad Guidance Gap Review (Yen)
**Finding:** Current README omits all Squad team coordination and workflow. New contributors cannot discover the AI team structure, decision-tracking, or collaboration patterns from documentation alone.

**Concrete gaps identified:**
1. No Squad overview or link to `.squad/team.md`
2. No team-member onboarding guidance (decisions.md, agent charters, inbox pattern)
3. No Squad CLI guidance (`@bradygaster/squad-cli watch` not documented)
4. No collaboration workflow (issue routing, approval gates, skill capture)

**Decision written to:** `.squad/decisions/inbox/yen-readme-review.md`

**Recommendation:** Add "🤖 Collaborative Development with Squad" section after Quick Start to cover: roster link, CLI usage, decision-tracking, collaboration pattern, reusable skills.

**Business risk:** Onboarding friction for new team members; Squad workflow invisible to contributors unfamiliar with repo.

- 2026-04-22: For the featured readiness proof story, `app/src/components/Projects.tsx` must show exactly one primary repo per stage on the main surface; leaving secondary repos as co-equal cards muddies the journey and weakens buyer trust.
- 2026-04-22: `app/src/components/CaseStudies.tsx` must mirror the same selected primary repos as `Projects.tsx`; mismatched repo names across those two proof surfaces read like stale proof rather than a deliberate 3-step narrative.
- 2026-04-22: Current selected slate for QA review is Step 1 `agent-framework`, Step 2 `Moedim.Mcp.Fabric`, Step 3 `azure-trust-agents`; stale references currently present in review scope include `Bet.Extensions.Legacy`, `AppAuthentication`, `Moedim.AzureVault`, and `Moedim.ACA.Sessions`.
- 2026-04-22: Final repo-proof alignment passed QA when `Projects.tsx` and `CaseStudies.tsx` both converged on the same trio: `agent-framework`, `Moedim.Mcp.Fabric`, and `azure-trust-agents`.
- 2026-04-22: For this site, reviewer trust checks should treat stale internal repo slates in `.squad/decisions.md` as team-coordination risk, but buyer-facing approval still depends on whether the live proof surfaces stay aligned and non-invented.
- 2026-04-22 (Final Closure): Repo-proof alignment approved for production. Projects.tsx and CaseStudies.tsx now lock to canonical 3-repo trio: agent-framework → Moedim.Mcp.Fabric → azure-trust-agents. Secondary repos demoted to supporting detail. Lint ✅, build ✅. Buyer-facing proof surfaces now authoritative for future edits.
