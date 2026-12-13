# Claude lead connector package files

`host.json` and `package.json` for the lead connector's own Function App. The Deploy workflow
copies them over the built `api/dist` and production `api/node_modules`, zips the result and
deploys it to the Function App from `infra/mcp-connector.bicep`.

- `package.json` points `main` at `dist/mcp/main.js`, so only the MCP server loads (never the site API).
- `host.json` sets `routePrefix` to `""`, so the routes are `/mcp` and `/.well-known/oauth-protected-resource`.

The code lives in `api/src/mcp/` and `api/src/lib/oauth/store.ts`. See `docs/outreach-admin.md`.
