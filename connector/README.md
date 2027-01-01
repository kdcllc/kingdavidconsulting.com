# Claude lead connector package files

`host.json` and `package.json` for the lead connector's own Function App. The Deploy workflow
copies them over the built `api/dist` and production `api/node_modules`, zips the result and
deploys it to the Function App from `infra/mcp-connector.bicep`.

- `package.json` points `main` at `dist/mcp/main.js`, so only the MCP server loads (never the site API).
- `host.json` sets `routePrefix` to `""`, so the routes are `/mcp` and `/.well-known/oauth-protected-resource`.

The code lives in `api/src/mcp/` and `api/src/lib/oauth/store.ts`. See `docs/outreach-admin.md`.

## Blog tools

The same connector (same sign-in and scope) edits the blog in `blog/content/` through pull requests:

| Tool             | What it does                                                         |
| ---------------- | -------------------------------------------------------------------- |
| `list_posts`     | Lists posts that are published or waiting in an open pull request    |
| `get_post`       | Returns one post's Markdown and frontmatter                          |
| `draft_post`     | Creates or updates a post on `blog/<slug>` and opens a pull request  |
| `add_post_image` | Downloads an https image onto the post's branch and returns Markdown |
| `publish_post`   | Merges the post's pull request once every check has succeeded        |

`publish_post` refuses a pull request that changes files outside `blog/content/` (or 300 or more files), or that changes a symlink, submodule or other entry that is not a regular file;
on a branch behind `master` it updates the branch and asks you to publish again after the checks.

Nothing deletes content. The only removal is a post's `blog/<slug>` branch after its pull request
is merged.

They need five app settings, set by `infra/mcp-connector.bicep` from the Deploy workflow. While any
is empty, the tools answer that blog publishing is not set up.

| Setting                      | Source                                                |
| ---------------------------- | ----------------------------------------------------- |
| `GITHUB_APP_ID`              | Repository variable `BLOG_GITHUB_APP_ID`              |
| `GITHUB_APP_INSTALLATION_ID` | Repository variable `BLOG_GITHUB_APP_INSTALLATION_ID` |
| `GITHUB_APP_PRIVATE_KEY`     | Secret `BLOG_GITHUB_APP_PRIVATE_KEY` (PEM contents)   |
| `GITHUB_REPO_OWNER`          | The repository running the workflow                   |
| `GITHUB_REPO_NAME`           | The repository running the workflow                   |

Owner setup: [docs/blog-self-hosting.md](../docs/blog-self-hosting.md).
