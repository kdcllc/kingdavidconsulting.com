# Project Context

- **Owner:** kdcllc
- **Project:** kingdavidconsulting.com
- **Stack:** React 19, TypeScript, Vite, Azure Static Web Apps, Bicep
- **Created:** 2026-04-17

## Learnings

- Azure migration services need specific, credible framing to convert enterprise buyers.
- Technical details should reinforce trust without overwhelming the page.
- **2026-04-17 (README Fix):** Dev instructions must be accurate or the entire setup loses credibility. Broken npm install at repo root is a hard blocker for contributors. Upstream documentation (Squad CLI, copilot CLI) must align with team guidance to reduce friction and support autonomy.
- **2026-04-22 (Contact truth fix):** Keep the 3-step readiness framework visible, but do not imply the Microsoft Forms intake captures a structured step unless the live form actually has that field. In this repo, the credible pattern is to use the step cards as framing guidance and tell visitors to put stage context into the existing help-message field. Key paths: `app/src/components/Contact.tsx`, `app/src/App.tsx`, `app/.env`.
- **2026-04-22 (Yen Rejection & Handoff to Basher):** ACTIVE TASK — Contact page copy promises step-selection capability that the Microsoft Form schema does not support. Yen rejected the 3-step readiness implementation due to schema mismatch. Saul's messaging fix passed (removed implementation transparency), but the underlying form capability gap remains. **Your job:** Assess Microsoft Forms schema; identify feasible structured-input paths (hidden fields, URL params, pre-fill, alternative service, JavaScript logic). Do NOT assume the form field exists. Deliver revised implementation that closes the trust gap without creating false promises. Reviewer lockout: Livingston & Saul cannot re-review this cycle. Yen will conduct final QA validation.

## Team Updates (2026-04-17)

### From Rusty (Strategy)
Site strategy audit: 13 positioning/conversion improvements in 3 tiers. Focus on trust signals gap (60→85/100) and Azure underemphasis. Quick wins in Week 1 (CTAs, testimonials, hero rewrite).

### From Livingston (Frontend)
Site upgrade complete. Reusable components (PageHero, CtaSection, DeliveryProcess), mobile nav, CTA consolidation, tablet breakpoints. Build ✅, lint ✅, all routes verified, approved for production.

### From Saul (Content)
10 messaging/SEO priorities identified: hero rewrite (outcome-focused), Azure service card, ROI language, sitemap fix (hash→routes), certifications, commercial case study, mid-funnel CTA, meta tags, schema markup, landing pages. Expected +30-50% organic traffic, +20-30% conversion improvement.

### From Yen (QA)
QA validation approved for production. All critical issues resolved: mobile nav (40% traffic recovered), contact form UX, CTA hierarchy, tablet responsiveness, form validation, accessibility (WCAG AA). Production-ready.

### From Saul (Content)
Repo selection complete. 7 prioritized public repos identified: Moedim.Mcp.Fabric (Fabric MCP), copilot-sdk-agents (Copilot SDK, A2A), hosted-agent-with-skills (Foundry agents, ACA), Moedim.ACA.Sessions (sessions, secure execution), Moedim.AzureVault (Key Vault), AppAuthentication (managed identity), Bet.Extensions.Legacy (ASP.NET modernization). Lead with business consequences, not technical novelty. Remove ollama-model-manager from featured projects.

### From Yen (QA/Review)
Repo proof updates approved. CaseStudies.tsx and Projects.tsx now reflect 7 repos with stronger Agentic AI + Azure positioning. No regression. Build ✅, lint ✅. Production-ready.

## Team Updates (2026-04-22)

### Re-Selected 3 AI-Agent-Focused Repos
**Task:** kdcllc requested re-selection of featured repos with stronger agentic AI focus.
**New Slate Rationale:**
- Step 1: agent-framework (agentic foundations, architecture patterns, orchestration, dual SDKs)
- Step 2: Moedim.Mcp.Fabric (governed tool integration for agents; unchanged from prior)
- Step 3: azure-trust-agents (multi-agent orchestration, MCP integration, OpenTelemetry observability, compliance workflow)

**Replaced:** Bet.Extensions.Legacy (Step 1 legacy modernization) → agent-framework; hosted-agent-with-skills (Step 3 scaffolding) → azure-trust-agents

**Impact on buyer journey:** "How do agents work?" → "How do I safely integrate tools?" → "Can you deliver production multi-agent systems?"

**Validation:** Lint ✅, build ✅, Projects.tsx updated, CaseStudies.tsx updated, proof patterns reframed around agentic AI.

### From Livingston (Frontend)
Implementation: Aligned Projects.tsx and CaseStudies.tsx to canonical 3-repo trio; demoted secondary repos to supporting detail. Both surfaces now show one primary repo per readiness step. Buyer-facing proof story now consistent.

### From Yen (QA/Closer)
**Initial review:** Rejected; Projects.tsx and CaseStudies.tsx alignment defects (secondary repos co-equal, stale references).
**Final review:** Approved for production. Both proof surfaces now lock to 3-repo canonical slate. Lint ✅, build ✅. Buyer-facing surfaces authoritative for future edits.
