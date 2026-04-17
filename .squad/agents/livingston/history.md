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

## Team Updates (2026-04-17)

### From Rusty (Strategy)
13 positioning/conversion improvements identified in 3 tiers. Tier 1: mid-page CTA (1.1), About quantification (1.2), Azure migration landing page (1.3), testimonials section (1.4). Focus on trust signals (60→85/100) and Azure underemphasis.

### From Saul (Content)
10 messaging/SEO priorities: hero rewrite (outcome), Azure service card, ROI language, sitemap fix, certifications, commercial case study, mid-funnel CTA, meta tags, schema, landing pages. Expected +30-50% organic, +20-30% conversion.

### From Basher (Technical)
Technical credibility 60→82/100 path. Critical: missing security/compliance certifications, no delivery methodology, weak case study credentials. 4-phase: weeks 1-2 delivery+compliance, weeks 2-4 architecture+stack, weeks 4-8 SEO+clients, ongoing blog.

### From Yen (QA)
All critical UX issues resolved and approved for production. Mobile nav (40% traffic recovered), contact form, CTA hierarchy, tablet responsiveness fixed. Build ✅, lint ✅, comprehensive device testing ✅.
