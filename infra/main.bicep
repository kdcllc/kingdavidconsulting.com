targetScope = 'resourceGroup'

@minLength(1)
@maxLength(64)
@description('Name of the environment')
param environmentName string

@minLength(1)
@description('Primary location for all resources')
@metadata({
  azd: {
    type: 'location'
  }
})
param location string

@description('Entra ID tenant that owns the app registration used to send mail.')
param graphTenantId string = '***REMOVED***'

@description('Application (client) ID of the Entra app registration with Mail.Send application permission.')
param graphClientId string = '***REMOVED***'

@description('Client secret VALUE (not the secret ID) for the app registration. Deliberately has no default: a credential must never be committed. azd prompts for it on the first provision and stores it in the environment.')
@secure()
param graphClientSecret string

@description('Licensed mailbox the notification is sent AS. Must be a real mailbox, not a distribution list or unlicensed alias.')
param graphSenderEmail string = 'info@kingdavidconsulting.com'

@description('Mailbox that receives inquiry notifications.')
param graphRecipientEmail string = 'inquiries@kingdavidconsulting.com'

var abbrs = loadJsonContent('./abbreviations.json')
var tags = {
  'azd-env-name': environmentName
}

var storageAccountName = '${abbrs.storageStorageAccounts}${replace(environmentName, '-', '')}' // Storage account names must be alphanumeric, no hyphens
var tableServiceName = 'default'
var contactTableName = 'ContactInquiries'
var rateLimitTableName = 'ContactRateLimit'
var functionAppName = 'func-${environmentName}'
var hostingPlanName = 'plan-${environmentName}'
var logAnalyticsName = 'log-${environmentName}'
var appInsightsName = 'appi-${environmentName}'

var storageConnectionString = 'DefaultEndpointsProtocol=https;AccountName=${storageAccount.name};AccountKey=${storageAccount.listKeys().keys[0].value};EndpointSuffix=core.windows.net'

// Static Web App
// Standard tier is required: the Free tier cannot link an external Function App backend.
resource staticWebApp 'Microsoft.Web/staticSites@2023-01-01' = {
  name: '${abbrs.webSitesStaticSites}${environmentName}'
  location: location
  sku: {
    name: 'Standard'
    tier: 'Standard'
  }
  tags: union(tags, { 'azd-service-name': 'web' })
  properties: {
    buildProperties: {
      appLocation: '/app'
      outputLocation: 'dist'
    }
  }
}

// Storage Account for contact inquiry persistence
resource storageAccount 'Microsoft.Storage/storageAccounts@2023-01-01' = {
  name: storageAccountName
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  tags: union(tags, { 'azd-service-name': 'storage' })
  properties: {
    accessTier: 'Hot'
    minimumTlsVersion: 'TLS1_2'
  }
}

// Table Storage Service
resource tableService 'Microsoft.Storage/storageAccounts/tableServices@2023-01-01' = {
  parent: storageAccount
  name: tableServiceName
}

// Contact Inquiries Table
resource contactTable 'Microsoft.Storage/storageAccounts/tableServices/tables@2023-01-01' = {
  parent: tableService
  name: contactTableName
}

// Cross-instance rate limit counters for the anonymous contact endpoint
resource rateLimitTable 'Microsoft.Storage/storageAccounts/tableServices/tables@2023-01-01' = {
  parent: tableService
  name: rateLimitTableName
}

// Log Analytics workspace backing Application Insights
resource logAnalytics 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: logAnalyticsName
  location: location
  tags: tags
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
  }
}

// Application Insights - without this, Graph send failures are invisible.
resource appInsights 'Microsoft.Insights/components@2020-02-02' = {
  name: appInsightsName
  location: location
  kind: 'web'
  tags: tags
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: logAnalytics.id
  }
}

// Azure Functions hosting plan
resource hostingPlan 'Microsoft.Web/serverfarms@2023-01-01' = {
  name: hostingPlanName
  location: location
  tags: union(tags, { 'azd-resource-id': 'api-plan' })
  sku: {
    name: 'Y1'
    tier: 'Dynamic'
  }
  kind: 'functionapp'
  properties: {
    reserved: true
  }
}

// Azure Function App for contact API
resource functionApp 'Microsoft.Web/sites@2023-01-01' = {
  name: functionAppName
  location: location
  kind: 'functionapp,linux'
  identity: {
    type: 'SystemAssigned'
  }
  tags: union(tags, { 'azd-service-name': 'api' })
  properties: {
    serverFarmId: hostingPlan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'NODE|20'
      ftpsState: 'Disabled'
      minTlsVersion: '1.2'
    }
  }
}

// App settings live in a child resource so they are declared in one place.
//
// NOTE: this collection is authoritative. Deploying replaces it wholesale, so
// any setting added by hand in the portal or via `az functionapp config
// appsettings set` is erased on the next provision. Add new settings HERE.
resource functionAppSettings 'Microsoft.Web/sites/config@2023-01-01' = {
  parent: functionApp
  name: 'appsettings'
  properties: {
    AzureWebJobsStorage: storageConnectionString
    WEBSITE_RUN_FROM_PACKAGE: '1'
    FUNCTIONS_EXTENSION_VERSION: '~4'
    FUNCTIONS_WORKER_RUNTIME: 'node'
    WEBSITE_NODE_DEFAULT_VERSION: '~20'
    APPLICATIONINSIGHTS_CONNECTION_STRING: appInsights.properties.ConnectionString
    STORAGE_CONNECTION_STRING: storageConnectionString
    CONTACT_TABLE_NAME: contactTableName
    RATE_LIMIT_TABLE_NAME: rateLimitTableName
    GRAPH_TENANT_ID: graphTenantId
    GRAPH_CLIENT_ID: graphClientId
    GRAPH_CLIENT_SECRET: graphClientSecret
    GRAPH_SENDER_EMAIL: graphSenderEmail
    GRAPH_RECIPIENT_EMAIL: graphRecipientEmail
    // Never 'true' in Azure: the mock mailer reports success without sending.
    GRAPH_USE_MOCK: 'false'
  }
}

// Link the Function App backend to the Static Web App so /api/* routes to it.
resource staticWebAppBackendLink 'Microsoft.Web/staticSites/linkedBackends@2023-01-01' = {
  parent: staticWebApp
  name: functionAppName
  properties: {
    backendResourceId: functionApp.id
    region: location
  }
  dependsOn: [
    functionAppSettings
  ]
}

output AZURE_LOCATION string = location
output AZURE_TENANT_ID string = tenant().tenantId

output AZURE_STATIC_WEB_APP_NAME string = staticWebApp.name
output AZURE_STATIC_WEB_APP_URL string = 'https://${staticWebApp.properties.defaultHostname}'
@secure()
output AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN string = staticWebApp.listSecrets().properties.apiKey

output STORAGE_ACCOUNT_NAME string = storageAccount.name
output CONTACT_TABLE_NAME string = contactTableName
output RATE_LIMIT_TABLE_NAME string = rateLimitTableName
output FUNCTION_APP_NAME string = functionApp.name
output FUNCTION_APP_URL string = 'https://${functionApp.properties.defaultHostName}'
output APPLICATIONINSIGHTS_NAME string = appInsights.name

output GRAPH_SENDER_EMAIL string = graphSenderEmail
output GRAPH_RECIPIENT_EMAIL string = graphRecipientEmail
