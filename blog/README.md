# King David Consulting tech blog

A static generator for `https://tech.kingdavidconsulting.com`. Posts are Markdown files. Client
JavaScript is the page-view beacon `/b.js` (every page except 404) and `/search.js` (only on
`/search`). On `tech.kingdavidconsulting.com`, `/b.js` also starts Microsoft Clarity (project
`ukfbb7ttam`). Automated browsers get neither.

## Authoring

- Posts: `blog/content/posts/<slug>.md`, served at `/<slug>`.
- Pages: `blog/content/pages/<slug>.md`, served at `/page/<slug>`.

The blog has no About page of its own: `/page/about` and `/page/about.md` redirect (301) to
`https://kingdavidconsulting.com/about` and `https://kingdavidconsulting.com/about.md`. Do not add `pages/about.md`.

The public blog shows no email address or `mailto:` link; link to
`https://kingdavidconsulting.com/contact` instead. `verify:dist` fails on either one in a built HTML,
Markdown, text, XML, JSON or web manifest file, code samples included, and also reads HTML-entity
spellings of `@`. It allows `git@host` SSH remotes and file names such as `logo@2x.png`, so write
example addresses another way.

Frontmatter sits between `---` lines, one `key: value` per line, and **every value is JSON**
(strings in double quotes, lists in brackets, `true`/`false`):

```
---
title: "Running agents on Azure"
description: "What we learned running agent workloads on Azure for a client, with code."
slug: "running-agents-on-azure"
datePublished: "2026-01-15"
tags: ["Azure", "AI"]
relatedServices: ["/ai-agent-development-azure"]
---
```

Any other key is rejected, as is a duplicate key.

| Key               | Required                           | Rule                                                                                       |
| ----------------- | ---------------------------------- | ------------------------------------------------------------------------------------------ |
| `title`           | yes                                | 1-110 characters, at most 20 words                                                         |
| `seoTitle`        | when `title` is over 65 characters | 1-65 characters; used for `<title>`                                                        |
| `description`     | yes                                | 50-160 characters                                                                          |
| `slug`            | yes                                | lowercase letters, digits and single hyphens, at most 120 characters; equals the file name |
| `datePublished`   | yes                                | a real date, `YYYY-MM-DD`                                                                  |
| `dateModified`    | no                                 | a real date, not before `datePublished` (default: `datePublished`)                         |
| `tags`            | no                                 | at most 8 entries of 1-40 characters                                                       |
| `cover`           | no                                 | a `/images/…` path ending in `.webp`, `.avif`, `.png`, `.jpg` or `.svg`, without `..`      |
| `coverAlt`        | with `cover`                       | non-empty text                                                                             |
| `relatedServices` | yes                                | 1-3 distinct service paths from the list below                                             |
| `draft`           | no                                 | `true` or `false` (default `false`)                                                        |

Service paths: `/for-ministries`, `/microsoft-copilot-consulting`, `/agent-kit`,
`/ai-agent-development-azure`, `/azure-cost-optimization`, `/dotnet-modernization`,
`/azure-migration-modernization`, `/forward-deployed-engineer`.

Some slugs are reserved, and the build fails on them. A post slug may not be `page`, `tag`, `tags`,
`archive`, `search`, `images`, `og`, `rss`, `sitemap`, `robots`, `llms`, `404` or `search-index`. A
page slug may not be all digits.

Body: GitHub-flavored Markdown. Raw HTML is dropped. If the body uses `#`, all its headings move
down one level, because the title is the page's only `<h1>`.

## Generated pages and navigation

Every page's header has a "← Back to main site" link to `https://kingdavidconsulting.com`. The footer
links Topics, Archive and RSS on the blog, and About, Contact and Privacy on the main site, and reads
"© King David Consulting LLC".

- `/` and `/page/<n>`: post listings, newest first, 12 per page. The first page shows the newest post
  as a hero card, a tag bar (up to 8 tags used by at least 2 posts, plus "All topics") and a card
  grid.
- `/tag/<slug>` and `/tag/<slug>/page/<n>`: posts with that tag.
- `/tags`: all tags with post counts. `/archive`: posts by year.
- `/search`: full-text search, marked `noindex`.

Post pages have breadcrumbs (Tech Blog, the first tag, the post), tag links, newer and older links,
and up to 3 related posts.

A tag's URL slug is the tag after NFKD normalization, lowercased, with `#` as `sharp`, `+` as `plus`,
`.net` as `dotnet`, and other runs of non-alphanumerics as `-`. Tags with equal slugs share one page.
Display labels fix acronyms (AI, API, .NET, C#). A tag with no URL-safe characters fails the build.

Every page except `/search` has a search form in its header that goes to `/search?q=`, so a search
URL can be shared. Search reads `/search-index.json` (title, description, tags, headings and body
text without code blocks, and read time in minutes). The index stores tag labels, plus a tag's slug
when the label does not already contain it, and `.net` and `dotnet` match each other. When nothing
matches, or search fails, the message links to Topics and the Archive. Without JavaScript, `/search`
links to `/tags` and `/archive`.

The build also writes `search-index.json`, `search.js` and `llms.txt`. The sitemap includes the
listing pages, tag pages, `/tags`, `/archive` and post cover images. `robots.txt` carries
`Content-Signal: search=yes, ai-input=yes, ai-train=yes`.

The Deploy workflow also copies `search-index.json` into the site's API as
`api/data/blog-posts.json`, which gives the admin's Analytics tab its article titles and read times.

## Drafts

`draft: true` leaves a post (or page) out of every generated page and feed. It is still validated.
Only images that published posts and pages reference (cover, shown or linked) are copied to the output, so an
image only a draft uses is not published. A linked file under `/images/` that is not an image is copied as it is.

## Images

Put files in `blog/content/images/` and reference them as `/images/<file>`. External and relative
image links, and missing files, fail the build. Width and height are read from image files.

## Build and preview

```
npm --prefix blog run build
npx serve blog/dist
```

The build takes `--content <dir>` and `--out <dir>` (emptied first); relative paths resolve against
the repository root:

```
npm --prefix blog run build -- --content blog/content/fixtures --out blog/dist
```

## CI and publishing

The shared Verify action, used by CI and Deploy, runs these blog gates after `npm ci`: lint, format
check (`format:check`), architecture rules (`arch`, dependency-cruiser), typecheck, tests with
coverage (`test:coverage`), `build` and `verify:dist`. `verify:dist` also checks the sitemap, unique
titles and descriptions, internal links, social and author metadata, the search index, `llms.txt`,
`robots.txt` and the JavaScript size budget. It fails on an `og:image` that is not on the blog's own
origin, on `cdn.hashnode.com` or `hashnode.dev` (`404.html` included), on an email address or
`mailto:` link, on a collection page without an `ItemList`, and when the `ItemList` structured data
of a collection page (paged listings, topic pages, `/tags`, `/archive`) does not match the list on
the page.

Posts can also be drafted from claude.ai through the
[connector](../connector/README.md#blog-tools): `draft_post` opens a pull request on `blog/<slug>`,
and after you review it, `publish_post` merges it once every check has succeeded. It refuses a pull
request that changes files outside `blog/content/`, or that changes a symlink, submodule or other entry that
is not a regular file. If the branch is behind `master`, it updates the
branch and asks you to publish again after the checks.

Deployment and hosting: see [`docs/blog-self-hosting.md`](../docs/blog-self-hosting.md).
