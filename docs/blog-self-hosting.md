# Blog self-hosting runbook

`https://tech.kingdavidconsulting.com` is built from `blog/` and deployed by the Deploy workflow to
its own Free-tier Static Web App (`swa-blog-kdcllc-prod`). These are the owner steps the repository
cannot do itself. Do them in order for the cutover from Hashnode; steps 7 to 9 are reference.

The blog's `/b.js` also starts Microsoft Clarity (project `ukfbb7ttam`), only on
`tech.kingdavidconsulting.com` and not in automated browsers.

Commands use two shell variables:

```bash
RG=<resource group that holds swa-kdcllc-prod>
BLOG=swa-blog-kdcllc-prod
```

1. **Infrastructure:** run the Infrastructure workflow (Actions > Infrastructure > Run workflow, on
   `master`), or:

   ```bash
   gh workflow run infra.yml -f resource_group="$RG" -f location=<region of swa-kdcllc-prod>
   ```

   Then confirm that the blog app exists:

   ```bash
   az staticwebapp list --resource-group "$RG" --query "[?starts_with(name,'swa-blog-')].name" -o tsv
   ```

   A deploy that ran before this step skipped the blog with a warning, so run Deploy again
   (`gh workflow run deploy.yml`). Set the `BLOG_SWA_NAME` repository variable only if the app has
   another name.

2. **GitHub App** (for publishing from claude.ai):
   - Create it at GitHub > Settings > Developer settings > GitHub Apps > New GitHub App. Make it
     private ("Only on this account") and clear "Webhook > Active".
   - Repository permissions: Contents read & write, Pull requests read & write, Checks read,
     Commit statuses read, Metadata read.
   - Generate a private key (downloads a `.pem` file). Under "Install App", install it on this
     repository only. The installation ID is the number at the end of the installation page's URL
     (`https://github.com/settings/installations/<id>`).
   - Set the two repository variables and the secret, then delete the local `.pem` file:

     ```bash
     gh variable set BLOG_GITHUB_APP_ID --body <app id>
     gh variable set BLOG_GITHUB_APP_INSTALLATION_ID --body <installation id>
     gh secret set BLOG_GITHUB_APP_PRIVATE_KEY --env production < path/to/key.pem
     gh workflow run deploy.yml
     ```

   - Branch protection on `master` requires the status checks `build`, `secret-scan` and
     `dependency-review`, with `strict: true` and 0 required reviews. The App can therefore merge
     without a review bypass, but only once those checks pass. A `blog/<slug>` branch that is behind
     `master` is updated by `publish_post`, only after its file-scope check and the status checks
     pass, and then asks you to publish again once the re-run checks pass. If the update fails (for
     example, a conflict), update it on the pull request. Running `draft_post` again commits to the
     existing branch and does not bring it up to date.

3. **Before cutover on Hashnode:**
   - Set each post's canonical / "original URL" (post editor > post settings) to
     `https://tech.kingdavidconsulting.com/<slug>`.
   - Screenshot or export the Hashnode analytics (blog Dashboard > Analytics). Done: the history was
     imported into the admin **Analytics** tab from the dashboard on 2026-12-31
     ([`hashnodeBaseline.ts`](../api/src/lib/analytics/hashnodeBaseline.ts)).
   - If posts changed since they were imported, import again while the domain still points to
     Hashnode, review the diff and merge it through a pull request:

     ```bash
     npm --prefix blog ci
     npm --prefix blog run import:hashnode
     ```

4. **Domain:** done on 2026-12-31. The `tech` CNAME now points to
   `ashy-hill-06411aa0f.8.azurestaticapps.net` (TTL 300), and the custom domain was added with TXT
   validation. The steps are kept for reference and rollback.
   - Write down the current CNAME target (needed for rollback) in step 9:

     ```bash
     dig +short CNAME tech.kingdavidconsulting.com
     ```

   - Add the domain to the blog Static Web App with **TXT** validation: Portal > the blog Static Web
     App > Custom domains > Add > Custom domain on other DNS >
     `tech.kingdavidconsulting.com` > TXT.
   - Create the TXT record shown, at your DNS provider, and wait for "Validated".
   - Then remove the custom domain in Hashnode (blog Dashboard > Domain), and change the `tech` CNAME
     to the blog app's default hostname:

     ```bash
     az staticwebapp show --name "$BLOG" --resource-group "$RG" --query defaultHostname -o tsv
     ```

   - Verify from the repository root. Every slug and `/rss.xml` must print 200, and
     `/page/forward-deployed-engineering` and `/page/about` must print 301:

     ```bash
     SITE=https://tech.kingdavidconsulting.com
     for file in blog/content/posts/*.md; do
       slug=$(basename "$file" .md)
       echo "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/$slug") /$slug"
     done
     for path in /page/forward-deployed-engineering /page/about /rss.xml; do
       echo "$(curl -s -o /dev/null -w '%{http_code}' "$SITE$path") $path"
     done
     ```

   - In the same shell, check the listing and search routes. `/tags`, `/archive`, `/search` and
     `/tag/agentic-ai` (an example tag) must print 200, `/page/1` must print 301 with a redirect to
     `/`, and the last command must print an `X-Robots-Tag: noindex` header:

     ```bash
     for path in /tags /archive /search /tag/agentic-ai; do
       echo "$(curl -s -o /dev/null -w '%{http_code}' "$SITE$path") $path"
     done
     curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' "$SITE/page/1"
     curl -sI "$SITE/search-index.json" | grep -i '^x-robots-tag'
     ```

5. **Search Console and Bing:** in Google Search Console and Bing Webmaster Tools, confirm the
   property covers `tech.kingdavidconsulting.com`, submit
   `https://tech.kingdavidconsulting.com/sitemap.xml`, and URL-inspect 3 posts.

6. **Hashnode retirement:** keep the publication read-only for 30 days after the cutover date (no new
   posts or edits), then delete it (blog Dashboard > General > Delete publication). Record the date
   here when the cutover is done.

   Cutover date: 2026-12-31

7. **GeoIP:** the location data (DB-IP City Lite: country, region, city and approximate city
   coordinates) is refreshed on every deploy ("Fetch GeoIP data" step, 15-minute timeout). On the
   first deploy, open that step's log and confirm the DB-IP download URL works: it should print
   `geoip: <month> <n> ranges, <m> locations, <bytes> bytes`. The step does not fail the run, so a
   broken download only shows there (locations are blank). The build fails if the gzipped output is
   over 40 MiB. To run it by hand (`--csv <file>` reads a local plain or gzipped CSV instead of
   downloading):

   ```bash
   npm --prefix api run build && node api/scripts/update-geoip.mjs
   ```

   The CC BY 4.0 attribution to DB-IP is on the privacy page and in the admin footnote ("Location
   data: IP geolocation by DB-IP (db-ip.com), CC BY 4.0. Map: Natural Earth.").

8. **Writing posts:** in VS Code (see [blog/README.md](../blog/README.md)), or from claude.ai with the
   connector: `draft_post` > review the pull request > `publish_post`. `publish_post` merges only when
   every check has succeeded and the branch meets the rules in step 2, and it refuses a pull request that
   changes files outside `blog/content/` (or 300 or more files). It also refuses symlinks, submodules and other
   non-regular (non-blob) entries. The changed files are compared from the base branch; if GitHub returns no
   file list, or the repository tree is too large to check, nothing is merged and the tool says so.

   The build copies only the images and other `/images/` files that published posts and pages reference, and fails on a missing one.
   `verify:dist` also rejects an off-origin `og:image`, the Hashnode hosts `cdn.hashnode.com` and `hashnode.dev` (`404.html` included), email addresses
   and `mailto:` links (HTML entities decoded), and a collection page without an `ItemList`.

   The blog and lead connector deploys are independent: a failure in one does not skip the other, and the
   run still fails.

9. **Rollback:** point the `tech` CNAME back to Hashnode and add the custom domain in Hashnode again.
   This works only while the Hashnode publication still exists.

   Old CNAME target: `hashnode.network` (from `dig` on 2026-12-30, before the cutover)
