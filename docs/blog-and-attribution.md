# Blog checklist and README attribution (owner steps)

The blog (`https://tech.kingdavidconsulting.com`, Hashnode) and the NuGet/GitHub READMEs are not
part of this repository's build, so these changes are made by hand. Apply the blog items after the
release that adds `/forward-deployed-engineer` is deployed.

## Hashnode checklist

- [ ] On the blog page `/page/forward-deployed-engineering`, set the page's canonical URL to
      `https://kingdavidconsulting.com/forward-deployed-engineer` if the static page offers it; otherwise
      replace the page content with a short "moved" note linking to that URL.
- [ ] On the same page, fix the dead roadmap link: `https://kingdavidconsulting.com/ai-roadmap`
      (returned 404 on 2026-12-30) becomes `https://kingdavidconsulting.com/ai-strategy-roadmap`.
- [ ] End the FDE posts (`/forward-deployed-engineer-microsoft-partner-consulting` and
      `/how-to-hire-a-forward-deployed-engineer`) with a link to
      `https://kingdavidconsulting.com/forward-deployed-engineer` instead of the Agent Kit list.
- [ ] Use one brand name, "King David Consulting", in the blog title, header, footer, About page and
      SEO titles (replace "KDCLLC" and "KDC").
- [ ] In each post below, add a link to its matching service page. Site URLs start with
      `https://kingdavidconsulting.com`.

| Blog post (`https://tech.kingdavidconsulting.com/...`)                                          | Service page                     |
| ----------------------------------------------------------------------------------------------- | -------------------------------- |
| `how-to-hire-a-forward-deployed-engineer`                                                       | `/for-ministries`                |
| `forward-deployed-engineer-microsoft-partner-consulting`                                        | `/microsoft-copilot-consulting`  |
| `agent-kit-for-teams-announcing-commercial-support-for-kdcllc-skills`                           | `/agent-kit`                     |
| `how-agent-kit-built-shir`                                                                      | `/agent-kit`                     |
| `why-i-built-agent-kit`                                                                         | `/agent-kit`                     |
| `design-patterns-for-agentic-ai-systems`                                                        | `/ai-agent-development-azure`    |
| `ai-agentic-design-pattern-prompt-chaining`                                                     | `/ai-agent-development-azure`    |
| `turning-sec-filings-into-ai-fuel-inside-moedimedgars-mcp-powered-gateway-to-edgar`             | `/ai-agent-development-azure`    |
| `streamline-your-dev-workflow-with-azure-ai-cli-and-ai-agents-boost-productivity-and-cut-costs` | `/azure-cost-optimization`       |
| `scheduling-generative-ai-jobs-inside-azure-container-apps`                                     | `/azure-cost-optimization`       |
| `migrate-from-automapper-to-moedimmapper-faster-safer-easier-to-debug`                          | `/dotnet-modernization`          |
| `simplifying-task-scheduling-in-net-core-with-cronscheduleraspnetcore-and-generative-ai`        | `/dotnet-modernization`          |
| `introducing-azure-rbac-role-matching-skill-md-a-practical-path-to-least-privilege-access`      | `/azure-migration-modernization` |
| `deploying-ravendb-accelerator-to-azure-container-apps-using-azd-up`                            | `/azure-migration-modernization` |

The site links back to posts from `app/src/content/blogPosts.ts`; keep the two in step. Both FDE posts
are also linked from `/forward-deployed-engineer` (the reading list in
`app/src/pages/ForwardDeployedEngineerPage.tsx`).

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
| Clarity            | Tags `utm_source` and `utm_campaign`                                                                                                                                                                    |

"Privacy request" messages are not recorded in [outreach](outreach-admin.md). Form setup is in
[contact-setup.md](contact-setup.md).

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
