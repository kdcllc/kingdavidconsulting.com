# Contact backend decommission checklist

The repository no longer contains the contact backend (Azure Functions API, Table Storage,
Microsoft Graph notification). The site is now a static-only Azure Static Web App, and contact
is handled by Microsoft 365 Bookings.

**Nothing was deleted in Azure or GitHub.** Every step below is manual and still to be done by
the owner. Resource names follow `infra/main.bicep` as it was before removal, where `{env}` is the
azd environment name (for example `kdcllc-prod`).

## 1. Unlink the Static Web App linked backend

Do this first, so `/api/*` stops routing to the Function App before it is deleted.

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

Keep the Static Web App `swa-{env}` and the resource group.

## 3. Delete the Entra app registration

- Delete the app registration with client id `***REMOVED***` (tenant
  `***REMOVED***`), including its client secret and the `Mail.Send`
  application permission and admin consent.
- Optionally remove any Exchange application access policy that scoped it to the sender mailbox
  `info@kingdavidconsulting.com`.

## 4. Unset azd environment values

In the azd environment (`azd env set NAME ""` or edit via `azd env`), unset or remove:

- `GRAPH_*`, if present (`GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID`, `GRAPH_CLIENT_SECRET`, `GRAPH_SENDER_EMAIL`, `GRAPH_RECIPIENT_EMAIL`)
- `STORAGE_*`, if present (`STORAGE_ACCOUNT_NAME`, `STORAGE_CONNECTION_STRING`)
- `FUNCTION_APP_*`, if present (`FUNCTION_APP_NAME`, `FUNCTION_APP_URL`)
- `CONTACT_TABLE_NAME`, `RATE_LIMIT_TABLE_NAME`, `APPLICATIONINSIGHTS_NAME`, if present

Keep `AZURE_STATIC_WEB_APP_*`, `AZURE_LOCATION`, and `AZURE_TENANT_ID`.

## 5. GitHub secrets and variables no longer needed

- Secret `AZURE_FUNCTIONAPP_PUBLISH_PROFILE`: delete.
- Variable `FUNCTION_APP_NAME` (if set): delete.
- Keep `AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN` (or the legacy `AZURE_STATIC_WEB_APPS_API_TOKEN`);
  the static deploy workflow still uses it.

## 6. Optional: Static Web App SKU

The Standard SKU was only required so the Static Web App could link an external Function App
backend. With the backend gone, the Free tier is enough for a static site. The SKU in
`infra/main.bicep` was intentionally left at Standard; downgrading is optional and is the owner's
call.

## Deferred by owner

`.azure/kdcllc-prod/.env` is tracked in git and contains the Static Web App deployment token and
storage account keys. It was left as-is, per the owner decision in the goal Q&A (row 14); the
`.gitignore` `.azure` entry and the `AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN` bicep output were also
left unchanged. When ready, reset the Static Web App deployment token, rotate (or delete with the
storage account) the storage keys, and untrack the file. Until then treat those secrets as exposed.
