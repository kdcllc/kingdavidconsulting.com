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

@description('Custom email domain registered with Azure Communication Services Email')
param emailDomainName string = 'kingdavidconsulting.com'

@description('Data location for the Communication and Email services')
param dataLocation string = 'United States'

@description('Link the email domain to the Communication Service. ACS links only verified custom domains, so the first run creates the domain unlinked.')
param linkEmailDomain bool = false

var abbrs = loadJsonContent('./abbreviations.json')
var tags = {
  'azd-env-name': environmentName
}
// ACS and Storage names are globally unique.
var suffix = uniqueString(resourceGroup().id)

// Static Web App (static-only: no linked backend).
// The Standard SKU is kept unchanged (owner decision); it was only required while a
// Function App backend was linked, so it can be reviewed for a downgrade later.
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

// Azure Communication Services Email with a customer-managed (custom) domain.
resource emailService 'Microsoft.Communication/emailServices@2023-04-01' = {
  name: '${abbrs.communicationEmailServices}${take(environmentName, 30)}-${suffix}'
  location: 'global'
  tags: tags
  properties: {
    dataLocation: dataLocation
  }
}

resource emailDomain 'Microsoft.Communication/emailServices/domains@2023-04-01' = {
  parent: emailService
  name: emailDomainName
  location: 'global'
  tags: tags
  properties: {
    domainManagement: 'CustomerManaged'
    userEngagementTracking: 'Disabled'
  }
}

resource communicationService 'Microsoft.Communication/communicationServices@2023-04-01' = {
  name: '${abbrs.communicationCommunicationServices}${take(environmentName, 30)}-${suffix}'
  location: 'global'
  tags: tags
  properties: {
    dataLocation: dataLocation
    linkedDomains: linkEmailDomain ? [emailDomain.id] : []
  }
}

resource storageAccount 'Microsoft.Storage/storageAccounts@2023-01-01' = {
  name: '${abbrs.storageStorageAccounts}${suffix}'
  location: location
  kind: 'StorageV2'
  sku: {
    name: 'Standard_LRS'
  }
  tags: tags
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
    supportsHttpsTrafficOnly: true
    // Required: the Functions app reads the storage connection string (shared key).
    allowSharedKeyAccess: true
  }
}

output AZURE_LOCATION string = location
output AZURE_TENANT_ID string = tenant().tenantId

output AZURE_STATIC_WEB_APP_NAME string = staticWebApp.name
output AZURE_STATIC_WEB_APP_URL string = 'https://${staticWebApp.properties.defaultHostname}'
@secure()
output AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN string = staticWebApp.listSecrets().properties.apiKey

output communicationServiceName string = communicationService.name
output storageAccountName string = storageAccount.name
output mailFrom string = 'DoNotReply@${emailDomainName}'
output emailDomainVerificationRecords object = emailDomain.properties.verificationRecords
