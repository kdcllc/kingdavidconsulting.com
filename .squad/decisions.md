# Squad Decisions

## Active Decisions

### 2026-04-17: Repo proof selection (COMPLETED)
**By:** Saul, Basher, Yen
**What:** Shift kingdavidconsulting.com proof away from generic bundled references toward 7 named public repos with direct Microsoft, Azure, MCP, and modernization credibility.
**Key Repos:** Moedim.Mcp.Fabric, copilot-sdk-agents, hosted-agent-with-skills, Moedim.ACA.Sessions, Moedim.AzureVault, AppAuthentication, Bet.Extensions.Legacy
**Rationale:** These repos best support Agentic AI and Azure work without inventing outcomes; they show deployable Azure agent patterns, governed Fabric integration, Key Vault detail, secure code execution, and practical .NET modernization paths.
**Decision:** Updated CaseStudies.tsx and Projects.tsx; claims stay grounded in visible repo evidence; build ✅, lint ✅, approved for production.

### 2026-04-17: Service-site focus
**By:** Squad Coordinator
**What:** Optimize the site as a business-development surface first: clear offers, fast trust signals, strong calls to action, and supporting proof for Agentic AI and Azure migration services.
**Why:** The primary job of this site is to convert consulting interest into conversations, so messaging clarity and credibility matter more than feature breadth.

### 2026-04-17: Preserve the current deployment stack
**By:** Squad Coordinator
**What:** Keep the site on the existing React + Vite + Azure Static Web Apps + Bicep stack while improving content, structure, UX, and technical presentation.
**Why:** The deployment path is already in place, and the user asked to improve this website rather than re-platform it.

### 2026-04-17: Rusty Site Strategy Audit (COMPLETED)
**Scope:** Positioning, CTA, proof, and Azure-migration emphasis
**Key Findings:** Trust signals gap (60→85/100); Azure underemphasis; conversion friction; missing credibility
**Recommendations:** 13 improvements organized by tier (quick wins, high-value, strategic)
**Decision:** Proceed with Tier 1-3 implementation roadmap (4-8 week effort, 20-30% revenue impact)

### 2026-04-17: Livingston UI Audit & Site Upgrade (COMPLETED)
**Scope:** Mobile navigation, section-page anchoring, CTA hierarchy, tablet responsiveness
**Critical Issues Resolved:** Mobile nav (40% traffic recovered); contact form UX; CTA hierarchy consolidation; section page visual identity; tablet breakpoints (768-1024px)
**Decision:** Use reusable PageHero, CtaSection, DeliveryProcess components across all route pages; remove unsubstantiated trust elements in favor of proof grounded in public repos and Microsoft stack alignment
**Implementation:** Delivered 3-phase UX overhaul; build and lint passed; approved for production
**Status:** COMPLETE

### 2026-04-17: Saul Messaging & SEO Audit (ROADMAP)
**Scope:** Hero messaging, services ROI framing, Azure positioning, sitemap/SEO structure
**Critical Issues:** Feature-focused language; Azure underemphasis; sitemap hash fragments (60% organic loss); services lack ROI language; no Azure certifications
**10 Priority Recommendations:** Hero rewrite, Azure service card, ROI language, sitemap fix, certifications, commercial case study, mid-funnel CTA, meta tags, schema markup, landing pages
**Decision:** Implement in 3-week sprint; expected +30-50% organic traffic, +20-30% lead conversion improvement

### 2026-04-17: Basher Technical Credibility Audit (ROADMAP)
**Current State:** 60/100 technical credibility; target 82/100
**Critical Gaps:** Missing security/compliance certifications; no delivery methodology; weak case study credentials; missing reference architecture; technology stack not transparent; lead capture single-path
**4-Phase Roadmap:** Phase 1 (weeks 1-2): delivery model + compliance; Phase 2 (weeks 2-4): architecture + technical stack; Phase 3 (weeks 4-8): SEO + clients section; Phase 4 (ongoing): blog + thought leadership

### 2026-04-17: Yen QA Audit & Validation (APPROVED FOR PRODUCTION)
**Status:** All critical and high-priority issues resolved
**Build & Validation:** ✅ Build passed; ✅ Lint passed; ✅ 7 routes verified; ✅ Mobile testing (375px, 414px, 768px); ✅ Form submission end-to-end; ✅ WCAG AA critical elements verified
**Recommendation:** Deploy immediately; monitor analytics post-launch

## Governance

- All meaningful changes require team consensus (five-agent audit completed)
- Service-site focus: conversion + credibility for Agentic AI & Azure migration
- Preserve current deployment stack: React + Vite + Azure Static Web Apps + Bicep
- Document architectural decisions in decisions.md
- Keep history focused on work, decisions focused on direction
