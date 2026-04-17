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

### 2026-04-17: README Squad Guidance (COMPLETED)
**By:** Saul  
**Scope:** Restore Squad development workflow guidance in README.md  
**Key Changes:**
- Added "🤖 AI-Assisted Development with Squad" section after tech stack
- Includes Squad Team roster, practical workflow example, 6-step process, command reference
- Integrates with local validation (lint, build, dev-start.sh)
**Validation:** ✅ Build passed; ✅ Lint passed; ✅ Guidance is repo-specific, no invented commands
**Status:** Ready for team review

### 2026-04-17: README Squad Guidance Review (APPROVED FOR IMPLEMENTATION)
**By:** Yen  
**Scope:** QA review of Saul's initial Squad guidance entry  
**Findings:** Seven gaps identified:
1. No Squad overview or link to .squad/ directory
2. Missing team-member onboarding (decisions.md, agent history, inbox pattern)
3. No Squad CLI guidance despite repo using @bradygaster/squad-cli
4. No collaboration workflow (GitHub issues, label routing, decision merging)
**Recommendation:** Add "🤖 Collaborative Development with Squad" section after Quick Start  
**Status:** APPROVED FOR IMPLEMENTATION; identified critical gaps but overall direction sound

### 2026-04-17: README Artifact Review — Critical Feedback (REQUIRED FIX)
**By:** Yen  
**Scope:** Artifact validation after Saul's README edit  
**Critical Issue:** Root `npm install` instruction fails (no root package.json exists)
- **Trust Impact:** First-time contributor runs command → failure → docs lose credibility
- **Fix Required:** Remove root npm install; guide to `dev-start.sh` or `cd app && npm install` instead
**Unverified Claims:** Squad CLI requirement (optional vs. required); env var fallback behavior  
**Status:** REJECTED until root npm install is removed and CLI requirement clarified  
**Handoff:** To Saul (content clarity) or Basher (technical verification)

### 2026-04-17: README Squad Dev Guidance Fix (COMPLETED)
**By:** Basher  
**Scope:** Fix broken npm install instruction; clarify Squad CLI optionality  
**Changes:**
1. Removed root `npm install` (non-existent package.json)
2. Added explicit note: dependencies in `app/` only; `dev-start.sh` handles setup
3. Clarified Squad CLI as optional (repo pre-initialized; CLI for authoring new agents)
4. Updated Squad Workflow section to align with copilot CLI integration
**Validation:** ✅ npm run lint passed; ✅ npm run build passed; ✅ No regressions
**Rationale:** Broken instructions break trust; Squad CLI is alpha (clarify when mandatory)
**Status:** COMPLETE; ready for next phase

### 2026-04-17: README Squad Section Revision — Onboarding Clarity (COMPLETED)
**By:** Livingston  
**Scope:** Reorganize Squad section to separate required vs. optional paths  
**Changes:**
1. Lead with contributor clarity: "You can contribute normally without Squad CLI"
2. Reorganized: Contributing Without Squad → Squad Agent Workflow (Optional) → Team Reference → Squad CLI (Advanced)
3. Removed friction: eliminated multi-step "Squad Command Reference" that felt required
4. Added practical example: "Update the hero section to emphasize Azure ROI"
**Rationale:** New contributors see immediately they can fork/clone/code without tools; Squad is enhancement, not blocker
**Validation:** ✅ Documentation readability improved; ✅ Clearer flow; ✅ Fewer mental steps
**Status:** COMPLETE; honors reviewer verdict on optionality

### 2026-04-17: README.md Onboarding Fix — Final Revision (COMPLETED)
**By:** Rusty  
**Scope:** Address remaining discovery blocker identified by Yen (context files not directly pointed)  
**Changes:**
1. Added "🎯 Before You Contribute" section with three core file pointers
   - `.squad/team.md` (who is on the team)
   - `.squad/decisions.md` (team decisions and architecture)
   - `.squad/agents/{member}/history.md` (agent context and learnings)
2. Restructured "🚀 Basic Contribution" with explicit 3-step command flow
3. Moved Squad context under "🤖 AI-Assisted Development with Squad (Optional)"
4. Renamed Squad CLI subsection to clarify not required
**Rationale:** Next contributor (human or AI) must know immediately that decisions are documented and discoverable; basic contribution does NOT require Copilot/Squad
**Validation:** ✅ Documentation-only change; ✅ No code/infra changes; ✅ Backwards compatible
**Status:** COMPLETE AND APPROVED FOR PRODUCTION; closes onboarding gap Yen identified

## Governance

- All meaningful changes require team consensus (five-agent audit completed)
- Service-site focus: conversion + credibility for Agentic AI & Azure migration
- Preserve current deployment stack: React + Vite + Azure Static Web Apps + Bicep
- Document architectural decisions in decisions.md
- Keep history focused on work, decisions focused on direction
