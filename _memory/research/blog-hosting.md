---
title: "Blog hosting: Hashnode vs self-hosted, on the tech subdomain"
topic: blog-hosting
date: 2026-12-30
status: adopted
recheck_by: 2027-06-30
goals: [blog-self-hosting]
supersedes: []
memory: [20261230T225042Z-c0ec2cd5]
---

# Blog hosting: Hashnode vs self-hosted, on the tech subdomain

## Question

Should the company blog (`https://tech.kingdavidconsulting.com`, about 20 posts on Hashnode)
stay on Hashnode or be self-hosted? The constraints are: no Google Analytics; if we migrate,
the analytics must run inside our own Azure; comments only if they help SEO. The owner keeps
the subdomain and will not move posts to `kingdavidconsulting.com/blog`.

## Load-bearing conclusions

- Google treats subdomains and subfolders the same for ranking. Keeping `tech.*` costs no
  ranking; what it gives up is mostly operational (one sitemap, one Search Console property).
- Comments carry no SEO benefit for a low-traffic technical blog. Do not add them.
- Hashnode's SEO output on our posts is adequate (verified 2026-12-30): a self canonical,
  `BlogPosting` and `BreadcrumbList` JSON-LD, and a sitemap.
- Hashnode put its GraphQL API behind payment on 2026-05-13 and launched Pro ($5/mo per seat)
  on 2026-06-11. Pro is now required for custom domains, but existing custom domains are
  grandfathered. Ours still serves.
- Hashnode headless (Option C) is rejected: it is paid, Hashnode's analytics stop populating,
  and with the subdomain kept it gains nothing.
- If we self-host, use the same slugs on the same hostname. That needs no redirects and no
  index move. Analytics would be a cookieless beacon to an Azure Function writing to the
  existing Table Storage account (daily-salted visitor hash, no IP stored). It costs under
  $1/mo, and Clarity stays.
- Content can be exported for free through `<slug>.md` on any post (verified).

## Per-question findings

Confidence: **high** = documented by an official source · **medium** = several
independent sources agree · **low** = inferred or single community source.

### Q1: Subdomain vs subfolder

No ranking difference per Google's statements (Mueller 2017). No controlled study shows a
subfolder lift, and Ahrefs (Stox) argues against moving for SEO alone. — confidence: medium
(the report cites secondary copies of Google's statements)

### Q2: Hashnode plans, analytics, export

Pro costs $5/mo or $50/yr and gates the custom domain (grandfathered for us), the API,
headless mode, webhooks and GitHub backup. Analytics cover views, referrers, countries,
browsers and devices. Retention is undocumented and there is no documented export of the
analytics data. `.md` export works on every post. — confidence: high (Hashnode changelog and
/pro page; live checks)

### Q3: Headless on our domain

Technically viable but needs Pro. Hashnode's view counts stop in headless mode. — confidence: medium

### Q4: Self-host pipeline

gray-matter → remark/rehype → Shiki at build time, with no hydration of post bodies, plus
RSS, sitemap, `BlogPosting` JSON-LD and sharp OG images. This reuses the existing prerender
pipeline. — confidence: medium (community practice)

### Q5: In-app analytics

The recommended design is a beacon → Function → Table Storage, with tables `Hits`
(PK yyyyMMdd), `DailyAgg` (nightly timer) and `Salts` (deleted after 48 h). Self-hosted
Plausible, Umami or Matomo would cost about $15–40/mo with a managed database, which is
overkill. The App Insights browser SDK sets cookies, so it is a poor fit. Clarity sets cookies
(EEA consent rules since 2025-10-31) and keeps data off our Azure, so it is not a system of
record. — confidence: medium (design inferred; cost low)

### Q6: Comments

Google statements: comments are not a ranking factor, and low-quality user content can hurt.
— confidence: medium

## Decisions

- **Adopted:** keep `tech.kingdavidconsulting.com` as the blog host name (owner decision, 2026-12-30).
- **Rejected:** moving posts to `/blog` (owner preference; no ranking reason to move).
  Hashnode headless (paid; analytics lost). Comments (no SEO value). Google Analytics (owner).
  Self-hosted Plausible, Umami or Matomo (cost and upkeep).
- **Adopted (2026-12-30):** self-host on the same subdomain (B-sub), with in-app analytics for both sites and MCP blog tools — goal `blog-self-hosting`.

## Open questions

- Is the publication confirmed grandfathered in Hashnode billing?
- B-sub only: does it need a second Static Web App for the `tech.*` host, and is the beacon
  same-origin or cross-origin (CORS)? Check against SWA docs.
- B-sub only: which GeoIP database, under what license, and how will it be refreshed?
- Hashnode analytics retention and export: screenshot what you have before any move.

## Sources

Full source list in `_memory/work/research/blog-hosting/report.md` (scratch). Key sources:

1. [Hashnode Pro](https://hashnode.com/pro) — Hashnode, accessed 2026-12-30
2. [GraphQL API is moving to a paid offering](https://hashnode.com/changelog/2026-05-13-graphql-api-paid-access) — Hashnode, 2026-05-13
3. [Subdomain vs subfolder](https://ahrefs.com/blog/subdomain-vs-subfolder) — Ahrefs (P. Stox)
4. [Clarity Cookie Consent API - ConsentV2](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2) — Microsoft Learn
5. Live checks of tech.kingdavidconsulting.com (curl) — 2026-12-30
