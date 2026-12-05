# Contact backend decommission checklist

This document covers the **old** contact backend (a linked Function App, Table Storage and
Microsoft Graph notification), which the repository no longer contains. Contact is now an ACS
Email form served by the Static Web App's managed Functions API in `api/`; for the one-time setup
of that form, see [`contact-setup.md`](contact-setup.md).

**Nothing was deleted in Azure or GitHub.** Every step below is manual and still to be done by
the owner. Resource names follow `infra/main.bicep` as it was before removal, where `{env}` is the
azd environment name (for example `kdcllc-prod`).

## 1. Unlink the Static Web App linked backend

Do this first, so `/api/*` stops routing to the Function App before it is deleted. This step is
still required: the Infrastructure workflow (`.github/workflows/infra.yml`) fails while the Static
Web App still has a linked backend, because managed Functions cannot coexist with one.

- Portal: Static Web App `swa-{env}` > APIs > unlink the linked backend (named `func-{env}`).
- Or: `az staticwebapp backends unlink --name swa-{env} --resource-group rg-{env}` (or your `AZURE_RESOURCE_GROUP`).

## 2. Delete the Azure resources (resource group `rg-{env}`, or your `AZURE_RESOURCE_GROUP`)

| Resource | Name pattern | Notes |
|----------|--------------|-------|
| Function App | `func-{env}` | Linux, Node 20, system-assigned identity |
| Hosting plan | `plan-{env}` | Consumption (Y1) plan |
| Storage account | `st{env without hyphens}` | Holds the `ContactInquiries` and `ContactRateLimit` tables. Export any inquiry data you want to keep BEFORE deleting. |
| Application Insights | `appi-{env}` | |
| Log Analytics workspace | `log-{env}` | Backs Application Insights |

Keep the Static Web App `swa-{env}` and the resource group. Also keep the resources the current
`infra/main.bicep` provisions for the contact form: the ACS email service, the Communication
Service and the storage account named `st<uniqueString>`. Only the storage account named
`st{env without hyphens}` is the old account.

## 3. Delete the Entra app registration

- Delete the app registration with client id `<client-id>` (tenant
  `<tenant-id>`), including its client secret and the `Mail.Send`
  application permission and admin consent.
- Optionally remove any Exchange application access policy that scoped it to the sender mailbox
  `info@kingdavidconsulting.com`.

## 4. Unset azd environment values

In the azd environment (`azd env set NAME ""` or edit via `azd env`), unset or remove the
old backend's values below. These are azd environment values only; they are unrelated to the new
Static Web App app setting `STORAGE_CONNECTION_STRING`, which the contact form needs and which you
must keep.

- `GRAPH_*`, if present (`GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID`, `GRAPH_CLIENT_SECRET`, `GRAPH_SENDER_EMAIL`, `GRAPH_RECIPIENT_EMAIL`)
- `STORAGE_*`, if present (`STORAGE_ACCOUNT_NAME`, `STORAGE_CONNECTION_STRING`)
- `FUNCTION_APP_*`, if present (`FUNCTION_APP_NAME`, `FUNCTION_APP_URL`)
- `CONTACT_TABLE_NAME`, `RATE_LIMIT_TABLE_NAME`, `APPLICATIONINSIGHTS_NAME`, if present

Keep `AZURE_STATIC_WEB_APP_*`, `AZURE_LOCATION`, and `AZURE_TENANT_ID`.

## 5. GitHub secrets and variables no longer needed

- Secret `AZURE_FUNCTIONAPP_PUBLISH_PROFILE`: delete.
- Variable `FUNCTION_APP_NAME` (if set): delete.
- Keep `AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN`; the Deploy workflow still uses it.

## 6. Optional: Static Web App SKU

The Standard SKU was only required so the Static Web App could link an external Function App
backend. With the backend gone, the Free tier is enough for a static site. The SKU in
`infra/main.bicep` was intentionally left at Standard; downgrading is optional and is the owner's
call. The site now also runs the contact form's managed Functions API (`api/`); confirm the
tier you choose supports it before downgrading.

## Previously deferred: tracked `.azure` secrets (resolved)

`.azure/` is now untracked and git-ignored; the local files remain on disk so `azd` keeps working.
The Static Web App deployment token and storage account keys that were once committed in
`.azure/<env>/.env` were rotated, and the repository history was purged and published as a new repository on 2026-12-04 per
`docs/go-public-checklist.md`. Treat any copy of the old values as invalid.
