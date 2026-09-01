# Azure Contact Form Deployment Setup

## Status

**Contact Form Storage**: Operational. Inquiries are validated and persisted to Azure Table Storage.

**Email Notifications**: Configured through infrastructure. The `GRAPH_*` app settings are provisioned by `infra/main.bicep`, so provisioning is the only place they are set. What still has to be done by hand is the tenant-side work: the Entra app registration, admin consent for `Mail.Send`, and a licensed sender mailbox.

> There is no silent degradation. If Graph is not configured or a send fails, the API responds with `delivered: false` plus the fallback contact details, logs the exact Graph error code, and leaves the inquiry at `pending_review`. It never marks an inquiry `notified` without a real send.

## Overview

This document outlines the deployment configuration requirements for the Azure Contact Form feature, including infrastructure provisioning and Graph API setup.

## Prerequisites

### Azure Resources (Auto-provisioned)
- Azure Static Web App (Standard tier - required for backend linking)
- Azure Storage Account (Standard_LRS)
- Azure Table Storage (`ContactInquiries` and `ContactRateLimit` tables)
- Azure Function App (Node.js 20, Dynamic Y1 plan)
- Application Insights + Log Analytics workspace (Graph failures are logged here)

### Manual Configuration (Entra tenant)

> The Microsoft Entra app registration is intentionally not created inside Bicep. It is a tenant-level identity object, not a resource-group resource, and it requires admin consent, mailbox permissions, and a client secret that must not live in source control.

#### 1. Microsoft Graph API Configuration

1. **Create an Entra ID App Registration**
   - Azure Portal -> Microsoft Entra ID -> App registrations -> New registration (e.g. `kdcllc-contact-form-api`)
   - Note the **Application (client) ID** and **Directory (tenant) ID**

2. **Configure API Permissions**
   - App registration -> API permissions -> Add a permission
   - Microsoft Graph -> **Application permissions** (not Delegated) -> `Mail.Send`
   - **Grant admin consent** for the tenant. Without consent the token is issued but every send returns 403.

3. **Create a Client Secret**
   - Certificates & secrets -> New client secret
   - Copy the **Value** column, not the **Secret ID**. The Value is a ~40 character string like `abC8Q~...`; the Secret ID is a GUID. Using the GUID produces `AADSTS7000215: Invalid client secret provided`.
   - Save it somewhere safe. It is shown only once.

4. **Confirm the sender mailbox**
   - `GRAPH_SENDER_EMAIL` must be a real, licensed Exchange Online mailbox (user or shared). A distribution list or unlicensed alias returns `ResourceNotFound` from Graph.
   - `Mail.Send` application permission grants access to *every* mailbox in the tenant. Scope it down with an application access policy:

     ```powershell
     New-ApplicationAccessPolicy -AppId <client-id> `
       -PolicyScopeGroupId <sender-mailbox-or-mail-enabled-group> `
       -AccessRight RestrictAccess `
       -Description "Restrict contact form app to the inquiries mailbox"
     ```

   - The app does **not** need Send As permissions. Mail is sent through `POST /users/{sender}/sendMail`, and the message deliberately carries no explicit `from`, which would otherwise trigger `ErrorSendAsDenied`.

#### 2. Application settings

All Function App settings are declared in `infra/main.bicep` under the `functionAppSettings` resource, and that collection is **authoritative** - a provision replaces it wholesale.

> Anything you add by hand in the portal or with `az functionapp config appsettings set` is erased on the next `azd provision`. Add new settings to `infra/main.bicep`, not to the portal.

These are Bicep parameters, and all but the secret carry a default:

| Parameter | Default | Notes |
|---|---|---|
| `graphTenantId` | `97ceb2e5-...` | Directory (tenant) ID |
| `graphClientId` | `e30244e6-...` | Application (client) ID |
| `graphClientSecret` | **none** | Secret **Value**; `@secure()`, prompted on provision |
| `graphSenderEmail` | `info@kingdavidconsulting.com` | Licensed mailbox to send as |
| `graphRecipientEmail` | `inquiries@kingdavidconsulting.com` | Mailbox that receives inquiries |

`graphClientSecret` deliberately has no default. A credential must never be committed, so azd prompts for it on provision and saves it under `.azure/<env>/`, which is gitignored.

```bash
azd provision   # prompts for graphClientSecret
azd deploy
```

There is no `infra/main.parameters.json`; azd prompts for anything without a default and remembers it per environment. To change one of the other values, edit its default in `infra/main.bicep` and regenerate the ARM template:

```bash
az bicep build --file infra/main.bicep --outfile infra/main.json
```

> `infra/main.json` is a compiled artifact. Never hand-edit it — regenerate it from `main.bicep`, or the two drift and the deployed settings stop matching the template. That drift is what caused the `GRAPH_*` settings to go missing previously.

> After the first provision, run `git status` and confirm nothing under `.azure/` is staged. That directory holds the deployment token and the Graph secret.

`GRAPH_USE_MOCK` is pinned to `"false"` by Bicep. It must never be `"true"` in Azure - the mock mailer returns success without sending anything.

#### 3. Development Setup (Local Testing)

`api/local.settings.json` ships with `GRAPH_USE_MOCK=true`, which logs the composed email instead of sending it. To exercise real delivery locally, set `GRAPH_USE_MOCK` to `false` and fill in `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID`, and `GRAPH_CLIENT_SECRET`. Do not commit real values.

Run Azurite for local Table Storage; the client automatically allows the plain-http local endpoint.

## Verifying email delivery

The API exposes a diagnostics endpoint that reports which settings are present, without echoing any secret:

```bash
# Host key: Function App -> App keys -> default
curl "https://func-{environment}.azurewebsites.net/api/health?code=<host-key>"
```

A healthy response has `"status": "ok"` and `"email": { "ready": true, "usingMock": false }`. Anything missing is named in `problems`.

Then submit a real inquiry and confirm:

- The response JSON contains `"delivered": true`.
- The row in `ContactInquiries` has `status = notified`. A row stuck at `pending_review` means the send failed - the reason is in Application Insights.

## Why the Entra app is configured outside Bicep

Azure resources (Static Web App, Storage account, Function App, Application Insights) are provisioned by Bicep. The mail identity is not:

- Entra app registrations are tenant-scoped, not resource-group-scoped.
- `Mail.Send` requires admin consent, which is an explicit administrative act.
- Client secrets are credentials and must not appear in deployment outputs or source control.
- Mailbox permissions are governed by the organization's Exchange/Entra admins and vary by tenant policy.

Email delivery is not optional to the user experience: if it is unconfigured, the form still saves the inquiry, but it tells the submitter delivery failed and shows the fallback contact details rather than pretending the message got through.

## Deployment Steps

### Initial Deployment

```bash
# 1. Authenticate with Azure
azd auth login

# 2. Create a new environment
azd env new

# 3. Provision and deploy
azd up

# This will:
# - Create resource group
# - Deploy Static Web App
# - Deploy Storage Account and table
# - Build and deploy frontend + API
```

### Post-Deployment Configuration

After `azd up` completes:

1. Confirm `/api/health` reports `"status": "ok"` (see *Verifying email delivery* above)
2. Submit a test inquiry and confirm the response contains `"delivered": true`
3. Confirm the row in `ContactInquiries` reached `status = notified`

### Updating Configuration

To update environment variables after initial deployment:

```bash
# Redeploy with updated configuration
azd deploy
```

## Deployment Outputs

After successful deployment, `azd up` outputs:

- `AZURE_STATIC_WEB_APP_URL` - URL of your website
- `AZURE_STATIC_WEB_APP_NAME` - Name of the Static Web App
- `STORAGE_ACCOUNT_NAME` - Name of the Storage account
- `CONTACT_TABLE_NAME` - Name of the contact inquiries table
- `RATE_LIMIT_TABLE_NAME` - Name of the rate limit counter table
- `FUNCTION_APP_NAME` / `FUNCTION_APP_URL` - The Function App backing `/api/*`
- `APPLICATIONINSIGHTS_NAME` - Where Function App logs land

The storage connection string is deliberately not an output: it embeds an account key.

## API Endpoint

The contact form submits to: `POST /api/contact`

### Request Body

```json
{
  "name": "string (required, 2-100 chars)",
  "email": "string (required, valid email)",
  "phone": "string (required, 10+ digits/chars)",
  "company": "string (required, 2-100 chars)",
  "topic": "string (required, one of: Strategy, Development, Modernization, Training, other)",
  "message": "string (required, 10-1000 chars)",
  "antiSpamAnswer": "number (required, answer to spam challenge)"
}
```

### Response (Success)

```json
{
  "success": true,
  "message": "Thanks for your inquiry. We will be in touch soon.",
  "redirectUrl": "/contact/thank-you",
  "data": { "inquiryId": "1234567890-abc123" },
  "delivered": true
}
```

`delivered` is `false` when the inquiry was saved but the notification email did not send. In that case `fallback` is included so the UI can offer a direct contact path:

```json
{
  "success": true,
  "message": "Thanks for your inquiry. We saved it, but our email notification did not go through ...",
  "data": { "inquiryId": "1234567890-abc123" },
  "delivered": false,
  "fallback": { "email": "info@kingdavidconsulting.com", "phone": "+1 (844) 900-KDCLLC" }
}
```

### Response (Failure)

```json
{
  "success": false,
  "code": "validation_error",
  "message": "...",
  "details": ["A valid phone number is required."],
  "fallback": { "email": "info@kingdavidconsulting.com", "phone": "+1 (844) 900-KDCLLC" }
}
```

`code` is one of `validation_error`, `rate_limited`, `delivery_failed`, `server_error`.

## Storage Schema

Contact inquiries are stored in Azure Table Storage with the following structure:

**Table**: `ContactInquiries`

| Column | Type | Description |
|--------|------|-------------|
| PartitionKey | string | YYYY-MM (year-month for efficient querying) |
| RowKey | string | Unique inquiry ID (timestamp-based) |
| id | string | Inquiry ID (mirrors RowKey) |
| name | string | Submitter name |
| email | string | Submitter email |
| phone | string | Submitter phone |
| company | string | Submitter company |
| topic | string | Inquiry topic |
| message | string | Inquiry message |
| sourceIp | string | Client IP address |
| createdAt | string | ISO timestamp of submission |
| status | string | pending_review, notified, or archived |

**Table**: `ContactRateLimit`

| Column | Type | Description |
|--------|------|-------------|
| PartitionKey | string | Always `contact` |
| RowKey | string | Client IP address |
| count | number | Requests in the current window |
| firstRequestAt | number | Epoch ms the window opened |
| lastRequestAt | number | Epoch ms of the most recent request |

## Troubleshooting

### Inquiries are saved but no email arrives

Start with `GET /api/health?code=<host-key>` - it names any missing setting directly.

- **`usingMock: true`** - `GRAPH_USE_MOCK` is `"true"` on the Function App. The mock mailer reports success and sends nothing. Bicep pins it to `"false"`; if it is `"true"`, something set it by hand.
- **`missingSettings` is non-empty** - the `GRAPH_*` app settings never reached the Function App. Check that `azd provision` ran after `azd env set`, and that you are looking at `func-{environment}`, not the Static Web App.
- **`AADSTS7000215: Invalid client secret provided`** - the secret **ID** (a GUID) was used instead of the secret **Value**.
- **`403` / access denied on sendMail** - `Mail.Send` was added as a Delegated permission, or admin consent was never granted.
- **`ResourceNotFound` / `404`** - `GRAPH_SENDER_EMAIL` is not a licensed Exchange Online mailbox.
- **`ErrorSendAsDenied`** - an application access policy is restricting the app away from that mailbox.

The full Graph error code and message are logged. Query Application Insights:

```kusto
traces
| where message contains "Graph" or message contains "[ContactForm]"
| order by timestamp desc
```

### Function App changes are not taking effect

The API is deployed by the `deploy_api_job` in `.github/workflows/azure-static-web-apps.yml`, or manually:

```bash
cd api && npm install && npm run build
func azure functionapp publish func-{environment}
```

The Static Web App deploy does not carry the API - it is a separate linked backend.

### Rate limiting (429 errors)

- The API limits to 5 inquiries per IP per hour, counted in the `ContactRateLimit` table so the limit holds across consumption-plan instances
- The client IP is taken from `x-azure-socketip` / `x-azure-clientip` (stamped by the Azure front end) before falling back to the spoofable `x-forwarded-for`
- The check fails open: if Table Storage is unavailable, inquiries are still accepted
- Check the `sourceIp` field in `ContactInquiries` for debugging; legitimate users can retry after the window expires

### Storage not persisting

- Verify `STORAGE_CONNECTION_STRING` is configured
- Check if Storage Account exists in Azure Portal
- Verify ContactInquiries table was created (visible in Storage Explorer)

## Cleanup

To remove all deployed resources:

```bash
azd down
```

This removes:
- Static Web App
- Storage Account
- Resource Group (if using dev/test environments)

## Additional Resources

- [Microsoft Graph Mail.Send Documentation](https://learn.microsoft.com/en-us/graph/api/user-sendmail)
- [Azure Static Web Apps](https://learn.microsoft.com/en-us/azure/static-web-apps/)
- [Azure Table Storage](https://learn.microsoft.com/en-us/azure/storage/tables/table-storage-overview)
- [Azure Developer CLI (azd)](https://learn.microsoft.com/en-us/azure/developer/azure-developer-cli/)
