---
name: "Readiness proof mapping"
description: "Reframe a consulting site around a staged readiness journey and map public proof to each stage without inventing client outcomes."
domain: "frontend-ux"
confidence: "high"
source: "earned"
---

## Context
Use this when a consulting or services site needs clearer buyer flow but cannot rely on testimonials or case studies with unverified outcomes.

## Patterns
- Lead with a short staged framework in the hero and an explicit in-page journey section before detailed service cards.
- Reframe service cards so each one corresponds to a buyer decision stage instead of a capability bucket.
- Organize proof by stage: repo-backed project mapping for credibility, then proof-pattern/use-case-template cards for translation into practical work.
- Once a final featured repo slate is chosen, keep one primary repo per stage on the main projects surface and mirror the same three primaries on adjacent proof surfaces.
- If contact intake is external, prompt users in-page to self-identify their current stage before they leave the page or open the form.
- If the external form only captures a generic free-text help message, keep the staged framework on-page but rewrite CTA/contact copy so it asks visitors to use that message for stage context instead of promising a structured step selector.

## Examples
- `app/src/components/Hero.tsx`
- `app/src/components/DeliveryProcess.tsx`
- `app/src/components/Services.tsx`
- `app/src/components/Projects.tsx`
- `app/src/components/CaseStudies.tsx`
- `app/src/components/Contact.tsx`

## Anti-Patterns
- Leading with disconnected service categories before visitors understand the path.
- Using case-study framing when the site cannot substantiate outcomes.
- Listing repos generically without showing how each one supports a buyer's next decision.
- Keeping stale or secondary repos as co-equal cards after a final 3-repo journey has been selected.
- Letting `Projects.tsx` and `CaseStudies.tsx` drift to different "primary" repo slates.
- Promising that a live embedded form captures a structured readiness stage when the actual intake only collects contact details plus a generic message.
