# Blog cross-links and README attribution

The blog (`https://tech.kingdavidconsulting.com`) is built from `blog/` in this repository. The
NuGet/GitHub READMEs are not, so those changes are made by hand.

## Blog cross-links

The blog is self-hosted from `blog/`. Each post's links to service pages come from its frontmatter
(`relatedServices`), so there is no hand-made checklist. See [blog-self-hosting.md](blog-self-hosting.md).

The site links back to posts from `app/src/content/blogPosts.ts`; keep the two in step.

## README link pattern (UTM)

```text
https://kingdavidconsulting.com/contact?utm_source=<nuget|github|blog>&utm_medium=readme&utm_campaign=<package-or-repo-lowercase>
```

Example:
`https://kingdavidconsulting.com/contact?utm_source=nuget&utm_medium=readme&utm_campaign=cronscheduler.aspnetcore`

- Allowed characters in each `utm_*` value: letters `A-Z a-z`, digits, space and `. _ ~ + - / :`.
  Each value is at most 100 characters. A value that breaks either rule is dropped; the message
  still sends. `utm_content` and `utm_term` are optional.
- A link whose separators were left as `&amp;` (copied from HTML or XML) is still read.
- The form also records the external referrer and the landing page. The referrer is stored without its
  query or hash (at most 300 characters), and the landing page path is at most 200 characters.
- First touch wins per browser session: the first visit that has a `utm_*` value or an external
  referrer is kept in `sessionStorage`, and later links do not replace it.

Where it shows:

| Place              | What you see                                                                                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Notification email | `Source: nuget / readme / cronscheduler.aspnetcore` (content and term follow in parentheses), plus `Referrer:` and `Landing page:` lines when present                                                   |
| Outreach lead      | A new lead gets source `contact form · <source / medium / campaign (content, term)>` (max 120 characters), or plain `contact form` when there are no `utm_*` values. An existing lead keeps its source. |
| Outreach note      | When there are `utm_*` values, the note ends with `[via <source / medium / campaign (content, term)>]`                                                                                                  |
| Clarity            | Tags `utm_source` and `utm_campaign`; the blog tags them in its own Clarity project, `ukfbb7ttam` (both on production hosts only)                                                                       |

"Privacy request" messages are not recorded in [outreach](outreach-admin.md). Form setup is in
[contact-setup.md](contact-setup.md).

## Page-view referrals

The page-view counts on the admin's Analytics tab record referrals separately from the contact form:

- A visit from the main site to the blog, or from the blog to the main site, is recorded with the
  other site's host. Rows stored before this rule have a blank referrer host for those visits. The report
  gives the rule's first day (`referrersSince`, 2027-01-01), and for a range that starts earlier the Analytics
  tab adds a note under the Referrers table.
- A link's `?ref=` value, else its `?source=` value, is recorded as the referrer only when the browser
  sent no referrer. The value is cut to 100 characters and lowercased, and may hold only `a-z`, digits,
  `.` and `-`; any other value is ignored.

## Package README checklist

- [ ] CometD.NetCore2: add a README to the NuGet package (`PackageReadmeFile`); campaign
      `cometd.netcore2`.
- [ ] CometD.NetCore.Salesforce: add a README to the package; campaign `cometd.netcore.salesforce`.
- [ ] Bet.Extensions packages: add a README to each package; campaign `bet.extensions` (or the
      package name in lowercase).
- [ ] Bet.Extensions: replace the Gmail contact address with the contact URL.
- [ ] In CronScheduler.AspNetCore, CometD.NetCore, CometD.NetCore.Salesforce and Bet.Extensions, put
      one line near the top: "Need help upgrading or running this in production?" linked with the
      pattern above (`utm_source=nuget` in the package README, `github` in the repository README).
