# Research Request: Consulting Website Material, Messaging, Information Architecture, and SEO

## Context (self-contained — assume no access to our codebase)

King David Consulting LLC is a United States consulting practice. Its website is intended to generate qualified conversations with organizations that need help with agentic AI delivery, AI strategy, data readiness, responsible adoption, Azure migration and modernization, Microsoft Copilot consulting, AI agent development on Azure, .NET modernization, technology support for ministries, and Azure cost optimization.

The core audience is business and technology decision-makers at Microsoft- and .NET-oriented organizations. The practice's stated point of view is:

- Start with one measurable business use case instead of broad AI experimentation.
- Treat data access, data quality, governance, and integration boundaries as a critical delivery path.
- Scale through a human-in-the-loop operating model, responsible rollout, trust, role-based enablement, and skilling.

Current home-page messaging includes:

- Eyebrow: "AI strategy & delivery"
- Main heading: "Move from AI interest to enterprise-ready transformation."
- Supporting copy: "King David Consulting LLC helps organizations turn AI interest into practical progress: one measurable use case, data readiness, responsible rollout, and an adoption plan that can actually scale."
- Main calls to action: "Start the strategy conversation" and "See the offer."

The current content structure includes these sections/pages:

- Home page: hero, three-part roadmap, three strategy-theme service cards, an email call to action, a Proof section, client logos, projects, About, and Contact.
- Services: business strategy; technology and data strategy; AI strategy, experience, and adoption.
- Solutions: Azure Consulting North Carolina; Microsoft Copilot Consulting; AI Agent Development; .NET Modernization; Technology for Ministries; Azure Cost Optimization.
- Proof/Case Studies: currently describes reusable strategy patterns, for example "One measurable use case before broad experimentation" and "Make data readiness the gating factor." It does not currently show named-client outcomes, metrics, or detailed project narratives.
- Contact: visitors choose a prefilled email draft for business strategy, data strategy, adoption and skilling, or a general inquiry. Email is explicitly the primary intake path; there is no visible web form.

The website is a React 19, TypeScript, and Vite single-page application deployed to Azure Static Web Apps. It has a static `robots.txt`, XML sitemap, `llms.txt`, a home-page canonical URL, descriptive meta tags, Open Graph/Twitter metadata, and WebSite and Organization JSON-LD in the initial HTML. Per-route title, description, canonical URL, Open Graph fields, and some Service/FAQ schema are inserted client-side after the app loads.

The published sitemap currently lists only these seven URLs:

- `/`
- `/services`
- `/case-studies`
- `/projects`
- `/clients`
- `/about`
- `/contact`

The six solution URLs above are not listed in the sitemap. The site has a blog at `https://tech.kingdavidconsulting.com/`.

Do not assume the practice has credentials, case-study permissions, customer metrics, certifications, locations, or service guarantees that are not stated above. Recommend only claims that can be substantiated. Where evidence would be needed, identify the exact evidence or approval needed rather than inventing proof.

## Questions to Answer

1. From the perspective of a prospective consulting buyer, does the current positioning make it immediately clear who the firm helps, what problems it solves, why it is credible, and what a visitor should do next? Identify the largest material and language gaps, ordered by expected impact on qualified inquiries.
2. Recommend a focused homepage information architecture for a B2B AI and Azure consulting practice. Specify the recommended section sequence, the decision a buyer should be able to make after each section, and which current sections should be retained, reshaped, combined, moved, or removed.
3. Recommend concrete messaging improvements for the home page and core service pages. Provide example copy for: the hero headline/subhead, primary CTA, credibility/proof section heading and introduction, service-category names, buyer-fit language, and contact/intake copy. Preserve a practical, enterprise-oriented voice; avoid hype, unsupported superlatives, and generic AI marketing language.
4. Explain how the existing "Proof" strategy-pattern cards should change to build credibility without fabricating case studies. Give at least two viable content models: one assuming named case studies and metrics can be approved, and one assuming confidentiality prevents that. For each, state the required evidence, layout, and buyer value.
5. Audit the likely SEO implications of this SPA structure. Cover indexability and rendering, canonical URLs, sitemap coverage, route-specific titles/descriptions/Open Graph data, structured data, crawlable internal links, local SEO only where geographically supportable, and the role of the separate blog. Identify which recommendations are foundational technical SEO versus content/authority work.
6. Propose a keyword and topic-cluster strategy for these verified service areas: agentic AI delivery, Azure migration/modernization, Microsoft Copilot consulting, AI agent development on Azure, .NET modernization, Azure cost optimization, and technology for ministries. Prioritize high-intent service-page opportunities over broad informational terms. Include search intent, suggested page or article type, target audience, suggested title/H1 angle, and internal-link destination.
7. Assess whether the email-only intake experience is appropriate for qualified B2B leads. Recommend the most effective primary and secondary calls to action, required trust/reassurance copy, and any lightweight qualification mechanism that improves lead quality without adding avoidable friction.
8. Provide a phased, prioritized backlog for the next 90 days: quick wins (0-2 weeks), material/SEO upgrades (2-6 weeks), and compounding content/authority work (6-12 weeks). For every recommendation, include impact, effort, dependency, owner type, and success metric.

## Constraints on Answers

- Cite a source URL for every factual SEO, search-engine, accessibility, conversion, or B2B buyer-behavior claim. Prefer official Google Search Central, Bing Webmaster Guidelines, Schema.org, Microsoft documentation, and reputable primary research. Label expert opinion or inference clearly.
- Distinguish recommendations that are standards/documented search-engine guidance from recommendations based on conversion and messaging judgment.
- Do not recommend keyword stuffing, doorway pages, fake testimonials, fabricated metrics, unverifiable partner claims, or schema that does not match visible content.
- Treat all current service claims as a scope description, not proof of outcomes. Flag any recommendation that requires client permission, legal review, analytics access, subject-matter validation, or design/development work.
- Prioritize qualified conversations and buyer comprehension over vanity traffic.
- If a question cannot be answered definitively without analytics, Search Console, competitor review, conversion data, or stakeholder interviews, say so and list the specific data needed.

## Required Report Structure

Return a markdown report with these sections:

1. Executive Summary
2. Buyer-Material Assessment
3. Recommended Information Architecture
4. Messaging and Copy Recommendations
5. Credibility and Proof Strategy
6. Technical and On-Page SEO Assessment
7. Keyword and Topic-Cluster Map
8. Conversion and Intake Recommendations
9. 90-Day Prioritized Backlog
10. Contradictions & Caveats
11. Open Questions and Required Evidence
12. Sources

Use tables where they improve prioritization. For every recommended change, make the rationale, evidence status, and expected outcome explicit.