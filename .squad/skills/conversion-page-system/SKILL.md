# Conversion Page System

## Pattern
When a services site feels flat, use a reusable structure of:
1. a concise page hero with a clear offer,
2. a mid-page CTA band that names the next step,
3. a delivery/process section that explains how work moves,
4. proof grounded in public artifacts only,
5. a contact section with both embed and direct-link fallback.

## Why it works
This gives every page a clear narrative arc: understand the offer, trust the delivery, then act. It also avoids relying on invented metrics or testimonials when the repo already contains more credible proof like open-source work, platform alignment, and existing client-logo assets.

## Applied here
- `app/src/components/PageHero.tsx`
- `app/src/components/CtaSection.tsx`
- `app/src/components/DeliveryProcess.tsx`
- `app/src/components/Contact.tsx`
- `app/src/App.tsx`

## Guardrails
- On contact surfaces, keep copy focused on the buyer's next step and reassurance. Do not explain embed mechanics, vendor choices, or other implementation details unless failure recovery requires it.
- If a staged framework matters for qualification, capture it with a simple explicit prompt or selection pattern. Avoid making visitors translate the stage into ad hoc free text.
- If the contact page promises a structured choice like "select your step," verify the embedded or linked form actually has that field. Do not promise structured capture in site copy when the external form only offers a generic free-text box.
