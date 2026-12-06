# Contact backend decommission record

This document records how the **old** contact backend was removed. That backend was a linked
Function App, Table Storage and Microsoft Graph notification, and the repository no longer
contains it. Contact is now an ACS Email form served by the Static Web App's managed Functions API
(its functions include `contact` and `challenge`) in `api/`; for the one-time setup of that form, see [`contact-setup.md`](contact-setup.md).

**Status: complete (2026-12-05).** Every step below was done in Azure, Entra ID and GitHub.
Resource names use `{env}` = `kdcllc-prod` (resource group `rg-kdcllc-prod`).

## 1. Unlink the Static Web App linked backend

Done. `swa-kdcllc-prod` has no linked backend, so `/api/*` is served by the managed Functions API.

To check (or to redo this on another environment):

- Portal: Static Web App `swa-{env}` > APIs > unlink the linked backend (named `func-{env}`).
- Or: `az staticwebapp backends unlink --name swa-{env} --resource-group rg-{env}`.

The Infrastructure workflow still checks for a linked backend and fails fast if one is present.

## 2. Delete the Azure resources

| Resource | Name | Result |
| --- | --- | --- |
| Function App | `func-kdcllc-prod` | Deleted |
| Hosting plan (Consumption) | `plan-kdcllc-prod` | Deleted |
| Storage account | `stkdcllcprod` | Deleted. Its `ContactInquiries` table was empty, so no data was exported. |
| Application Insights | `appi-kdcllc-prod` | Already absent |
| Log Analytics workspace | `log-kdcllc-prod` | Already absent |

`rg-kdcllc-prod` now holds only the Static Web App and the resources created by
[`infra/main.bicep`](../infra/main.bicep), named by pattern (`<suffix>` is
`uniqueString(resourceGroup().id)`):

| Resource | Name pattern |
| --- | --- |
| Static Web App (existing, not created by the template) | `swa-{env}` |
| ACS Email service, with the `kingdavidconsulting.com` domain | `email-{env}-<suffix>` |
| Communication Service | `acs-{env}-<suffix>` |
| Rate-limit Storage account | `st<suffix>`, the Infrastructure deployment's `storageAccountName` output |

The current Storage account is the `st<suffix>` account from the `storageAccountName` output. Do not
confuse it with the deleted `stkdcllcprod` or any other older `st...` account.

## 3. Delete the Entra app registration

Done. The app registration `kdcllc-contact-form-api` (Microsoft Graph `Mail.Send`) was deleted,
together with its client secret and admin consent.

Optional, not done: if an Exchange application access policy once scoped that app to the sender
mailbox `info@kingdavidconsulting.com`, it can be removed with Exchange Online PowerShell. It has
no effect now that the app is gone.

## 4. Unset azd environment values

Done. In the local azd environment `kdcllc-prod`, these were removed: the `GRAPH_*` values,
`STORAGE_ACCOUNT_NAME`, `STORAGE_CONNECTION_STRING`, `FUNCTION_APP_NAME`, `FUNCTION_APP_URL`,
`CONTACT_TABLE_NAME`, and `AZURE_STORAGE_*` (which pointed at a storage account that no longer
exists).

Kept: `AZURE_ENV_NAME`, `AZURE_LOCATION`, `AZURE_RESOURCE_GROUP`, `AZURE_SUBSCRIPTION_ID`,
`AZURE_TENANT_ID` and `AZURE_STATIC_WEB_APP_*`.

## 5. GitHub secrets and variables no longer needed

Done. The secret `AZURE_FUNCTIONAPP_PUBLISH_PROFILE` and the variable `FUNCTION_APP_NAME` are not
present. `AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN` is kept; the Deploy workflow still uses it.

## 6. Optional: Static Web App SKU

Not changed. The Static Web App stays on the Standard SKU (owner decision). The Standard SKU was
first needed to link the old Function App backend. The site now runs the contact form's managed
Functions API (`api/`); confirm a cheaper tier supports it before downgrading.
[`infra/main.bicep`](../infra/main.bicep) references the Static Web App as an `existing`
resource, so the SKU is changed in the Azure portal or with the Azure CLI, not in the template.

## Previously deferred: tracked `.azure` secrets (resolved)

`.azure/` is now untracked and git-ignored; the local files remain on disk so `azd` keeps working.
The Static Web App deployment token and storage account keys that were once committed in
`.azure/<env>/.env` were rotated, and the repository history was purged and published as a new repository on 2026-12-04 per
`docs/go-public-checklist.md`. Treat any copy of the old values as invalid.
