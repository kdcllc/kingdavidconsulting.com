# Project Context

- **Owner:** kdcllc
- **Project:** kingdavidconsulting.com
- **Stack:** React 19, TypeScript, Vite, Azure Static Web Apps, Bicep
- **Created:** 2026-04-17

## Learnings

- The site runs as a React/Vite frontend deployed to Azure Static Web Apps.
- UX changes should support lead generation for consulting services.
- Added a reusable conversion-page structure with `PageHero`, `CtaSection`, and `DeliveryProcess` in `app/src/components/` so route pages can feel intentional without one-off layouts.
- The strongest truthful trust signals in this repo are Microsoft ecosystem alignment (`app/index.html`, `app/src/main.tsx`, `README.md`), public GitHub work (`app/src/components/Projects.tsx`, `app/src/components/CaseStudies.tsx`), and the existing logo rail (`app/public/images/clients-logos/logos.json`).
- For contact UX, the resilient pattern is a two-column section with intake guidance, a direct-open fallback link, and the Microsoft Forms embed in `app/src/components/Contact.tsx`.
- Validation for frontend changes should be run from `app/` with `npm run build` and `npm run lint`.
- Updated the contact section to include a privacy note and a cleaned direct-link fallback for Microsoft Forms, with responsive embed sizing set via `clamp()` in `app/src/App.css`.
- Onboarding clarity for contributors: keep it unmistakably clear that Squad CLI is optional and that contributors can work on the repo without any Squad tooling. The repo's `.squad/` context is self-contained for team knowledge, but not a blocker for contribution.

- The home/services flow now works best when the 3-step readiness journey appears before detailed service cards, using `app/src/components/DeliveryProcess.tsx` as the explicit scannable framework section.
- Repo-backed trust now reads stronger when proof is organized by buyer stage instead of generic examples: `app/src/components/Projects.tsx` maps public repos to Steps 1-3 and `app/src/components/CaseStudies.tsx` acts as a proof library rather than case-study storytelling.
- Contact conversion improves when the UI prompts visitors to self-identify their current step before entering the external Microsoft Form; this pattern now lives in `app/src/components/Contact.tsx` with step cards plus a suggested first-line prompt.
- The current featured proof slate is a strict 3-repo journey: `agent-framework` for Step 1, `Moedim.Mcp.Fabric` for Step 2, and `azure-trust-agents` for Step 3; front-facing proof sections should not mix in older supporting repos.
- Keep `app/src/components/Projects.tsx` to exactly one primary repo card per readiness step, and mirror that same trio in `app/src/components/CaseStudies.tsx` so buyers do not see conflicting proof stories.
- For Step 1 proof, `agent-framework` should be framed as readiness and architecture evidence—workflow patterns, Python/.NET support, migration guidance, and observability—not as a shipped client outcome.

## Team Updates (2026-04-17)

### From Rusty (Strategy)
13 positioning/conversion improvements identified in 3 tiers. Tier 1: mid-page CTA (1.1), About quantification (1.2), Azure migration landing page (1.3), testimonials section (1.4). Focus on trust signals (60→85/100) and Azure underemphasis.

### From Saul (Content)
10 messaging/SEO priorities: hero rewrite (outcome), Azure service card, ROI language, sitemap fix, certifications, commercial case study, mid-funnel CTA, meta tags, schema, landing pages. Expected +30-50% organic, +20-30% conversion.

### From Basher (Technical)
Technical credibility 60→82/100 path. Critical: missing security/compliance certifications, no delivery methodology, weak case study credentials. 4-phase: weeks 1-2 delivery+compliance, weeks 2-4 architecture+stack, weeks 4-8 SEO+clients, ongoing blog.

### From Yen (QA)
All critical UX issues resolved and approved for production. Mobile nav (40% traffic recovered), contact form, CTA hierarchy, tablet responsiveness fixed. Build ✅, lint ✅, comprehensive device testing ✅.

## Team Updates (2026-04-22)

### From Basher (Technical)
Re-selected 3 AI-agent-focused repos: agent-framework (Step 1 agentic foundations), Moedim.Mcp.Fabric (Step 2 governed tools), azure-trust-agents (Step 3 multi-agent orchestration). Replaces legacy-focused slate with agentic AI narrative. Lint ✅, build ✅.

### From Yen (QA)
**Initial review:** Rejected due to Projects.tsx/CaseStudies.tsx alignment defects; secondary repos shown co-equal to primaries. Named Livingston to fix.
**Final review:** Approved after Livingston's implementation. Both proof surfaces now lock to canonical 3-repo trio. Lint ✅, build ✅, buyer-facing proof consistent.

### Canonical Proof Slate (Locked)
1. Step 1 — agent-framework
2. Step 2 — Moedim.Mcp.Fabric
3. Step 3 — azure-trust-agents

**Implementation:** Aligned Projects.tsx and CaseStudies.tsx to show one primary repo per step; demoted secondary repos to supporting detail. Treat buyer-facing surfaces as source of truth for future edits.
