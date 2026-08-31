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

var abbrs = loadJsonContent('./abbreviations.json')
var tags = { 
  'azd-env-name': environmentName
}

var storageAccountName = '${abbrs.storageStorageAccounts}${replace(environmentName, '-', '')}' // Storage account names must be alphanumeric, no hyphens
var tableServiceName = 'default'
var contactTableName = 'ContactInquiries'

// Static Web App
resource staticWebApp 'Microsoft.Web/staticSites@2023-01-01' = {
  name: '${abbrs.webSitesStaticSites}${environmentName}'
  location: location
  sku: {
    name: 'Free'
    tier: 'Free'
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

output AZURE_LOCATION string = location
output AZURE_TENANT_ID string = tenant().tenantId

output AZURE_STATIC_WEB_APP_NAME string = staticWebApp.name
output AZURE_STATIC_WEB_APP_URL string = 'https://${staticWebApp.properties.defaultHostname}'
@secure()
output AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN string = staticWebApp.listSecrets().properties.apiKey

output STORAGE_ACCOUNT_NAME string = storageAccount.name
output STORAGE_CONNECTION_STRING string = 'DefaultEndpointsProtocol=https;AccountName=${storageAccount.name};AccountKey=${storageAccount.listKeys().keys[0].value};EndpointSuffix=core.windows.net'
output CONTACT_TABLE_NAME string = contactTableName

// Graph configuration placeholders (to be configured via Key Vault or environment during deployment)
output GRAPH_CONFIGURATION_NOTE string = 'Graph API requires manual configuration via Key Vault. Set GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET, GRAPH_SENDER_EMAIL in Static Web App configuration.'

