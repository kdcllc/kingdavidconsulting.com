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

@secure()
param graphTenantId string = '***REMOVED***'

@secure()
param graphClientId string = '***REMOVED***'

@secure()
param graphClientSecret string = 'ce7af486-6491-4a9f-b22c-1882506e7698'

@secure()
param graphSenderEmail string = 'info@kingdavidconsulting.com'

@secure()
param graphRecipientEmail string = 'inquiries@kingdavidconsulting.com'

var abbrs = loadJsonContent('./abbreviations.json')
var tags = { 
  'azd-env-name': environmentName
}

var storageAccountName = '${abbrs.storageStorageAccounts}${replace(environmentName, '-', '')}' // Storage account names must be alphanumeric, no hyphens
var tableServiceName = 'default'
var contactTableName = 'ContactInquiries'
var functionAppName = 'func-${environmentName}'
var hostingPlanName = 'plan-${environmentName}'

// Static Web App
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
  tags: union(tags, { 'azd-service-name': 'api' })
  properties: {
    serverFarmId: hostingPlan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'NODE|20'
      appSettings: [
        {
          name: 'AzureWebJobsStorage'
          value: 'DefaultEndpointsProtocol=https;AccountName=${storageAccount.name};AccountKey=${storageAccount.listKeys().keys[0].value};EndpointSuffix=core.windows.net'
        }
        {
          name: 'FUNCTIONS_EXTENSION_VERSION'
          value: '~4'
        }
        {
          name: 'FUNCTIONS_WORKER_RUNTIME'
          value: 'node'
        }
        {
          name: 'STORAGE_CONNECTION_STRING'
          value: 'DefaultEndpointsProtocol=https;AccountName=${storageAccount.name};AccountKey=${storageAccount.listKeys().keys[0].value};EndpointSuffix=core.windows.net'
        }
        {
          name: 'CONTACT_TABLE_NAME'
          value: contactTableName
        }
        {
          name: 'GRAPH_TENANT_ID'
          value: graphTenantId
        }
        {
          name: 'GRAPH_CLIENT_ID'
          value: graphClientId
        }
        {
          name: 'GRAPH_CLIENT_SECRET'
          value: graphClientSecret
        }
        {
          name: 'GRAPH_SENDER_EMAIL'
          value: graphSenderEmail
        }
        {
          name: 'GRAPH_RECIPIENT_EMAIL'
          value: graphRecipientEmail
        }
      ]
    }
  }
}

// Link the Function App backend to the Static Web App
resource staticWebAppBackendLink 'Microsoft.Web/staticSites/linkedBackends@2023-01-01' = {
  parent: staticWebApp
  name: functionAppName
  properties: {
    backendResourceId: functionApp.id
    region: location
  }
}

output AZURE_LOCATION string = location
output AZURE_TENANT_ID string = tenant().tenantId

output AZURE_STATIC_WEB_APP_NAME string = staticWebApp.name
output AZURE_STATIC_WEB_APP_URL string = 'https://${staticWebApp.properties.defaultHostname}'
@secure()
output AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN string = staticWebApp.listSecrets().properties.apiKey

output STORAGE_ACCOUNT_NAME string = storageAccount.name
output STORAGE_CONNECTION_STRING string = 'DefaultEndpointsProtocol=https;AccountName=${storageAccount.name};AccountKey=${storageAccount.listKeys().keys[0].value};EndpointSuffix=core.windows.net'
output CONTACT_TABLE_NAME string = contactTableName
output FUNCTION_APP_NAME string = functionApp.name
output FUNCTION_APP_URL string = 'https://${functionApp.properties.defaultHostName}'

// Graph configuration placeholders (to be configured via Key Vault or environment during deployment)
output GRAPH_CONFIGURATION_NOTE string = 'Graph API requires manual configuration via Key Vault. Set GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET, GRAPH_SENDER_EMAIL in Function App configuration.'

