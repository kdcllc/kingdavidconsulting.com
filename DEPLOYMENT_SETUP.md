# Azure Contact Form Deployment Setup

## Status

✅ **Contact Form Storage**: Fully operational. Inquiries are validated and persisted to Azure Table Storage.

⏳ **Email Notifications**: Pending configuration. Graph API infrastructure is in place but email delivery requires Exchange mailbox Send As permissions. Configure when ready.

## Overview

This document outlines the deployment configuration requirements for the Azure Contact Form feature, including infrastructure provisioning and Graph API setup.

## Prerequisites

### Azure Resources (Auto-provisioned)
- Azure Static Web App (Standard tier - required for backend linking)
- Azure Storage Account (Standard_LRS)
- Azure Table Storage (ContactInquiries table)
- Azure Function App (Node.js 20, Dynamic Y1 plan)

### Manual Configuration (Optional - Email Notifications)

> **Note**: Email delivery via Microsoft Graph is optional and can be configured later. The contact form currently persists all inquiries to Azure Table Storage regardless of email configuration status. Configure email delivery only when you're ready to send notifications to your inbox.

> Important: the Microsoft Entra app registration is intentionally not created inside Bicep. It is a tenant-level identity object, not a normal Azure resource, and it requires admin consent, mailbox permission configuration, and a secure client secret. The deployment template creates the Azure resources and outputs config placeholders, but the Entra app itself must be provisioned outside the infrastructure template.

#### 1. Microsoft Graph API Configuration (Optional)

If you want the system to send email notifications, configure the following:

1. **Create an Azure Entra ID App Registration**
   - Go to Azure Portal → Microsoft Entra ID → App Registrations
   - Create a new app registration (e.g., "kdcllc-contact-form-api")
   - Note the **Application ID** (Client ID) and **Directory ID** (Tenant ID)
   - This is a tenant-scoped setup step and is not part of the Bicep resource group deployment because the app identity and mailbox permissions are tenant administration concerns.

2. **Configure API Permissions**
   - In the app registration, go to API Permissions
   - Add permission: Microsoft Graph → Application permissions → Mail.Send
   - Grant admin consent
   - This permission is required for the app to send email using Microsoft Graph.

3. **Create a Client Secret**
   - Go to Certificates & secrets
   - Create a new client secret
   - **SAVE THE VALUE** (you won't see it again)
   - Do not store it in source control or deployment output logs.

4. **Identify Mailbox Address and Configure Send As**
   - Determine the email address that will send inquiries
   - This can be a shared mailbox or regular mailbox address
   - **Important**: Configure Exchange permissions to allow the app identity to send as this mailbox
   - Must have permissions for the app to send as this mailbox
   - This is often a tenant-level mail configuration requirement and not something Azure infrastructure code should assume automatically.

#### 2. Configure Function App Environment Variables (Optional - Email)

The contact API is deployed as its own Azure Function App (`func-{environment}`), separate from the Static Web App, and Graph settings must be applied there — the Static Web App process never sees them.

To enable email notifications, configure these secrets in the Azure Function App:

1. Go to Azure Portal → Function App (func-{environment})
2. Settings → Environment variables (or Configuration → Application settings)
3. Add these Application settings:

   ```
   GRAPH_TENANT_ID = {Azure AD Tenant ID from step 1}
   GRAPH_CLIENT_ID = {App Registration Client ID}
   GRAPH_CLIENT_SECRET = {Client Secret from step 1}
   GRAPH_SENDER_EMAIL = {notification@yourdomain.com}
   GRAPH_RECIPIENT_EMAIL = {inquiries@yourdomain.com}
   STORAGE_CONNECTION_STRING = (automatically populated by azd)
   CONTACT_TABLE_NAME = ContactInquiries
   ```

4. Also configure fallback contact info (optional):
   ```
   FALLBACK_EMAIL = info@kingdavidconsulting.com
   ```

   Or via CLI:
   ```bash
   az functionapp config appsettings set -n func-{environment} -g <resource-group> --settings \
     GRAPH_TENANT_ID="<tenant-id>" \
     GRAPH_CLIENT_ID="<client-id>" \
     GRAPH_CLIENT_SECRET="<client-secret>" \
     GRAPH_SENDER_EMAIL="notification@yourdomain.com" \
     GRAPH_RECIPIENT_EMAIL="inquiries@yourdomain.com"
   ```

#### 3. Development Setup (Local Testing)

For local development/testing without Graph API:

1. Set `GRAPH_USE_MOCK=true` in your environment
2. The system will use a mock email sender instead of real Graph API
3. Inquiries are still persisted to local mock storage

## Why Email Configuration Is Optional

The contact form uses Microsoft Graph for outbound email, but email delivery is an optional feature. The form will continue to validate and persist all inquiries to Azure Table Storage regardless of email configuration status.

The Graph sender identity is not a normal Azure resource. When you're ready to enable email notifications, the Entra app registration must be created in the tenant, granted consent, and mapped to a valid mailbox. Bicep is used for the Azure resources (Static Web App, Storage account, Function app), while the mail identity and permission model are configured through Microsoft Entra admin workflows.

This separation is intentional because:

- Email delivery is optional; inquiries are persisted regardless
- Entra app registrations are tenant-scoped and not resource-group-scoped deployments.
- `Mail.Send` requires admin consent and mailbox-level permissions.
- Client secrets are sensitive credentials and should not be emitted in deployment outputs.
- Mailbox permissions are often managed by the organization’s Exchange/Entra admin and vary by tenant policy.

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

1. Get the Static Web App name from deployment outputs
2. Configure Graph API environment variables in Azure Portal (see section 2 above)
3. Test the contact form by submitting an inquiry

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
- `STORAGE_CONNECTION_STRING` - Connection string for Table Storage
- `CONTACT_TABLE_NAME` - Name of the contact inquiries table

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
  "status": "success",
  "message": "Thanks for your inquiry. We will be in touch soon.",
  "data": {
    "inquiryId": "1234567890-abc123"
  }
}
```

### Response (Failure)

```json
{
  "status": "error",
  "code": "validation_error",
  "message": "...",
  "contact": {
    "email": "info@kingdavidconsulting.com"
  }
}
```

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

## Troubleshooting

### Inquiries not being sent via Graph

- **Check 1**: Verify `GRAPH_CLIENT_ID` and `GRAPH_CLIENT_SECRET` are set on the Function App (`func-{environment}`), not the Static Web App
- **Check 2**: Confirm app registration has Mail.Send permission and admin consent
- **Check 3**: Verify `GRAPH_SENDER_EMAIL` has permission to send as that mailbox
- **Check 4**: Check Function App logs (Log stream / Application Insights)

### Rate limiting (429 errors)

- The API limits to 5 inquiries per IP per hour
- Check `sourceIp` field in storage for debugging
- Legitimate users can retry after the window expires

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
