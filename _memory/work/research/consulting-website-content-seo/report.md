# Research Report: Consulting Website Material, Messaging, Information Architecture, and SEO

**Date**: 2026-08-27 · **Source prompt**: `_research/prompts/consulting-website-content-seo.md`

## Summary of Findings

- The current site has a consistent, useful point of view: measurable AI use cases, data readiness, governance, and responsible adoption. It does not yet make its ideal buyer, concrete first engagement, or evidence of delivery immediately clear.
- The current hero is understandable but abstract. It describes a transformation journey rather than explicitly naming Microsoft- and .NET-oriented buyers and the practical outcome of a first AI use case.
- The XML sitemap omits six existing solution routes: Azure consulting, Microsoft Copilot consulting, AI agent development, .NET modernization, ministries, and Azure cost optimization. Adding canonical, indexable service URLs is a high-confidence quick win.
- Route-level SEO metadata and page schema are injected by the React client after the page loads. Moving important page content and metadata into the initial HTML through static prerendering is a high-value technical investigation, especially for reliable crawler and social-preview behavior.
- The current Proof and Projects sections describe reusable methods and example work. They are not substantiated client case studies, outcomes, or metrics. They should not be positioned as such without evidence.
- Email-only contact is a valid low-friction path but gives visitors limited choice. A clear expected-response statement and an optional short form or booking path may improve qualified inquiries, subject to owner preference and privacy review.

## Per-Question Answers

### Q1: Buyer-material assessment

**Verdict: partially clear.** The site clearly communicates a sensible AI-delivery method, but prospective buyers must infer who it is for, whether the firm has relevant experience, and what the first engagement looks like.

Highest-impact gaps:

1. The hero does not name the intended Microsoft- and .NET-oriented audience or a concrete engagement outcome.
2. Proof is strategy guidance rather than attributable evidence, client stories, or defensible outcomes.
3. Service labels follow an internal three-theme taxonomy more closely than buyer jobs-to-be-done.
4. Buyer fit, delivery boundary, and practitioner credibility need clearer, substantiated presentation.
5. Contact has a single email pathway and lacks response-time or process reassurance.

The report recommends plain, outcome-oriented language over unsupported superlatives. This aligns with Google's people-first content guidance and NN/g's homepage clarity guidance. Exact conversion impact requires analytics, Search Console, and inquiry-quality data.

### Q2: Recommended homepage information architecture

Recommended sequence:

| Order | Section | Buyer decision enabled | Current disposition |
| --- | --- | --- | --- |
| 1 | Hero: audience, problem, outcome, CTA | Is this for me? | Reshape |
| 2 | Buyer-fit strip | Do I recognize my situation? | Add |
| 3 | How we work: use case, data readiness, human-in-the-loop rollout | Do I trust the approach? | Retain and reshape roadmap |
| 4 | Services and solutions grid | Which offering fits? | Combine strategy cards and solution links |
| 5 | Evidence and outcomes | Have they done relevant work? | Reshape Proof |
| 6 | Client logos | Who trusts them? | Retain only with permission |
| 7 | About / who delivers the work | Are the people credible? | Strengthen |
| 8 | Contact and next step | How do I start? | Reshape |

Projects should be folded into evidence only when they represent actual, supportable engagements. The current implementation is best described as illustrative methodology and public-code references, not client proof.

### Q3: Messaging and copy recommendations

Suggested hero options:

- **AI delivery for Microsoft and .NET organizations, starting with one measurable use case.**
- **Turn AI interest into working systems on Azure: one use case, data readiness, responsible rollout.**

Suggested subhead:

> King David Consulting helps Microsoft- and .NET-oriented teams ship a first high-value AI use case, prepare their data and governance, and build a human-in-the-loop adoption plan that can scale.

Suggested primary CTA: **Book a scoping conversation** or **Start a use-case review**.

Suggested secondary CTA: **See how we work**.

Recommended buyer-job service labels:

| Current | Recommended |
| --- | --- |
| Business strategy | AI strategy: pick the use case worth doing first |
| Technology and data strategy | Data readiness and integration for AI |
| AI strategy, experience, and adoption | Responsible rollout, enablement, and skilling |
| Azure Consulting North Carolina | Azure migration and modernization, pending geographic validation |
| Microsoft Copilot Consulting | Microsoft Copilot consulting and rollout |
| AI Agent Development | AI agent development on Azure |
| Azure Cost Optimization | Azure cost optimization (FinOps) |

Potential buyer-fit copy, pending service-boundary approval:

> Best fit if you run on Microsoft, Azure, or .NET; have an AI opportunity to evaluate; and need data governance and adoption planned alongside delivery. Not a fit for broad experimentation without a business case or tool licensing without a delivery plan.

### Q4: Credibility and proof strategy

**Model A: named case studies.** Requires written client permission, legally approved and validated metrics, and an approved quote. Use a Challenge, Approach, Result, Quote, and Services Used structure.

**Model B: anonymized outcome briefs.** Requires internal validation of de-identified, real engagements and defensible directional or ranged results. Use the same Challenge, Approach, and Result structure, clearly marked as anonymized at the client's request.

The report recommends Model B first, with Model A pursued for one or two flagship engagements. Do not create testimonials, metrics, review schema, or case-study claims without evidence visible on the corresponding page.

### Q5: Technical and on-page SEO assessment

High-confidence implementation findings:

- The public sitemap lists seven core routes but does not list the six current solution pages.
- `robots.txt` permits crawling and references the sitemap.
- The initial HTML has site-level metadata, canonical, WebSite JSON-LD, and Organization JSON-LD.
- `SeoHead` updates route title, description, canonical, Open Graph tags, and schema in a React effect after route rendering.

Recommended technical SEO backlog:

1. Add all canonical, indexable solution routes to the sitemap, then submit it in Google Search Console and Bing Webmaster Tools.
2. Verify each route returns the correct status, canonical URL, content, internal links, and metadata to crawlers.
3. Evaluate static prerendering of public routes so key content, page metadata, canonical tags, and matching JSON-LD appear in the initial HTML.
4. Keep Service and FAQ schema consistent with visible page content. Add no review or aggregate-rating schema without genuine, visible reviews.
5. Ensure every service/solution page is linked from relevant content on the homepage and services page using descriptive link text.
6. Keep the North Carolina framing only if the firm can substantiate that geographic service focus. Do not create location-page variants without genuine relevance.
7. Use the blog for genuinely useful topic-cluster content that links descriptively to corresponding service pages. Assess any subdomain-to-subdirectory migration separately because of its risk and scope.

The external report states that major AI crawlers do not execute JavaScript. Treat this as a **risk hypothesis supported by a third-party Vercel/MERJ report**, not a permanent universal guarantee; crawler behavior changes and should be validated against current vendor documentation and server logs. The prerendering recommendation remains prudent for user-visible metadata, social previews, predictable crawlability, and broad agent compatibility.

### Q6: Keyword and topic-cluster map

Prioritize high-intent money pages before informational articles:

| Primary theme | Intent | Suggested page angle |
| --- | --- | --- |
| Azure migration consulting / Azure modernization services | Commercial | Azure Migration and Modernization for Microsoft-Aligned Teams |
| Microsoft Copilot consulting / Copilot rollout | Commercial | Microsoft Copilot Consulting: From License to Adoption |
| AI agent development on Azure | Commercial | AI Agent Development on Azure: Governed, Human-in-the-Loop |
| .NET modernization services | Commercial | .NET Modernization: Move Legacy Apps to Modern .NET on Azure |
| Azure cost optimization / Azure FinOps consulting | Commercial | Azure Cost Optimization and FinOps |
| Agentic AI delivery | Commercial and informational | Agentic AI Delivery: Use Case, Data Readiness, Responsible Scale |
| Technology for ministries / nonprofits | Commercial niche | Technology for Ministries and Nonprofits on Microsoft |

Suggested supporting blog topics: selecting the first AI use case; data readiness for AI; Copilot versus custom agents; Azure cost drivers; .NET upgrade planning; and nonprofit Azure grant stewardship. Validate search volume, keyword difficulty, and actual search queries before committing an editorial calendar.

### Q7: Conversion and intake recommendations

Keep email as an available channel. Test a clear primary scoping-call CTA and a secondary short form containing name, work email, company, and an open description of the desired outcome. An optional primary-interest selector can support routing. Do not add unnecessary high-friction qualification fields without evidence they improve lead quality.

Any contact surface should state a real response-time commitment only after owner confirmation and should include a privacy statement aligned with actual data handling.

### Q8: 90-day prioritized backlog

| Phase | Recommendation | Impact | Dependency | Success signal |
| --- | --- | --- | --- | --- |
| 0-2 weeks | Add missing canonical solution pages to sitemap | High | Search-console/webmaster access | Routes discovered and indexed |
| 0-2 weeks | Rewrite hero, CTA, buyer-fit, and service labels | High | Copy approval | More qualified inquiry starts; user-test clarity |
| 0-2 weeks | Add in-content links to every service/solution | Medium-high | Copy and web work | One crawlable click from relevant hubs |
| 0-2 weeks | Add contact process and privacy reassurance | Medium | Confirm actual handling | Fewer intake questions / completed inquiries |
| 2-6 weeks | Prerender public routes with per-route metadata/schema | Very high | Technical design and deployment validation | Initial HTML contains route content and metadata |
| 2-6 weeks | Add validated anonymized outcome briefs | High | Evidence validation | At least three credible briefs |
| 2-6 weeks | Add qualified booking/form alternative | High | Tool and privacy selection | Track inquiry channel and quality |
| 2-6 weeks | Strengthen About with approved practitioner credentials | Medium-high | Founder-provided bio | Explicit credibility signals |
| 6-12 weeks | Publish agentic-AI pillar and 4-6 supporting articles | High | SME review | Impressions and referral clicks |
| 6-12 weeks | Secure 1-2 approved, named case studies | High | Client/legal approval | Published case study with substantiated outcome |
| 6-12 weeks | Establish Search Console, analytics, and inquiry attribution | High | Tool access | Baseline dashboard and source-to-lead data |

## Contradictions & Caveats

- The external report describes the Projects section as potentially real work. Current source code shows three thematic, illustrative cards tied to public GitHub URLs, not client engagement narratives. It must not be treated as case-study proof unless supporting evidence is supplied.
- The report's statement that solution pages are "orphaned" is too strong. They are linked in the navigation, but absent from the sitemap and not currently surfaced in the shared homepage content as individual in-content solution links.
- The report's AI-crawler rendering claims depend on a 2024 third-party study and may change. Use official current crawler documentation, live server logs, and search-console/Bing URL inspection to make operational decisions.
- Claims about 2026 Gartner statistics, exact case-study influence percentages, Bing powering ChatGPT Search, and form-field conversion percentages must be independently verified before they appear in website copy, strategy decks, or acceptance criteria.
- A North Carolina service page requires genuine geographic relevance. No verified office, address, or local-service facts are present in the current repository.
- Case-study metrics, testimonials, client logos, Microsoft partner status, certifications, and response-time promises require explicit evidence or written permission.
- The research cites general structured-data guidance correctly in principle, but schema implementation must be tested against current Google rich-result eligibility; valid JSON-LD does not guarantee a rich result.

## Open Questions

1. Can the firm publish any named client, testimonial, logo, metric, or sector/size band? This determines the evidence model.
2. What client outcomes, delivery examples, and practitioner experience can be independently substantiated today?
3. Does the practice have a legitimate North Carolina presence or a clearly defined service area?
4. Which client personas, organization sizes, verticals, and engagement types are the intended priority?
5. Is Microsoft Bookings, Calendly, a form service, or email-only preferred for intake? What are the actual privacy and response-time commitments?
6. Do Google Search Console, Bing Webmaster Tools, Microsoft Clarity, and a conversion/inquiry attribution system have current data and access?
7. Are the solution routes live, canonical, and returning 200 responses in production? This must be checked before sitemap submission.
8. Which rendering approach is acceptable: Vite static prerendering, framework migration, edge/static generated route files, or another hosting-compatible approach?

## Promotion Checklist

- [ ] Confirm approved positioning, audience, and service boundaries.
- [ ] Validate crawler claims against current official documentation and production evidence.
- [ ] Promote approved positioning and SEO architecture facts into README.md.
- [ ] Create a feature goal after the owner chooses the phased scope and answers the material evidence questions.

## Sources Supplied With External Report

- Google Search Central: JavaScript SEO, JavaScript rendering troubleshooting, links, canonicals, sitemaps, structured data, and people-first content.
- Vercel/MERJ: "The Rise of the AI Crawler" and JavaScript indexing explainer.
- Nielsen Norman Group homepage guidance.
- Gartner press releases on B2B self-service buying and buyer confidence.
- Demand Gen Report, Heinz Marketing, and other secondary conversion/case-study sources.
- Microsoft for Nonprofits and Microsoft Learn Azure-grant guidance.
- Bing/Microsoft, Search Engine Land, Siteimprove, BrightLocal, and Wix resources.

Original full text supplied by the user in this conversation; this ingested report preserves the actionable findings, evidence caveats, and implementation constraints required for planning.