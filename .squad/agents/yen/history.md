# Project Context

- **Owner:** kdcllc
- **Project:** kingdavidconsulting.com
- **Stack:** React 19, TypeScript, Vite, Azure Static Web Apps, Bicep
- **Created:** 2026-04-17

## Learnings

- Quality for this project includes conversion clarity, trust signals, and functional correctness.
- QA should check business messaging and UX flow in addition to code behavior.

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
