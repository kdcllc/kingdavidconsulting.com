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

@description('Static Web Apps region for the blog site')
param blogLocation string = 'eastus2'

@description('Custom email domain registered with Azure Communication Services Email')
param emailDomainName string = 'kingdavidconsulting.com'

@description('Data location for the Communication and Email services')
param dataLocation string = 'United States'

@description('Link the email domain to the Communication Service. ACS links only verified custom domains, so the first run creates the domain unlinked.')
param linkEmailDomain bool = false

@description('Local part of the outreach sender address (the part before @). Empty skips the outreach sender. Set from the OUTREACH_SENDER_USERNAME production secret, never committed.')
param outreachSenderUsername string = ''

@description('Display name recipients see for the outreach sender. Set from the OUTREACH_SENDER_DISPLAY_NAME production secret, never committed.')
param outreachSenderDisplayName string = ''

@description('Object id of the principal granted read-only access to the storage tables (analytics data). Empty creates no role assignment.')
param dataReaderPrincipalId string = ''

@description('Principal type of dataReaderPrincipalId (User, Group or ServicePrincipal).')
param dataReaderPrincipalType string = 'User'

var abbrs = loadJsonContent('./abbreviations.json')
// Built-in role: Storage Table Data Reader.
var storageTableDataReaderRoleId = '76199698-9eea-4c19-bc75-cec21354c6b6'
var tags = {
  'azd-env-name': environmentName
}
// ACS and Storage names are globally unique.
var suffix = uniqueString(resourceGroup().id)

// Static Web App: referenced, never redeployed. Re-applying it from this template would
// drop its GitHub link properties (repositoryUrl, branch, provider, deploymentAuthPolicy),
// so the template only reads it. It must already exist (production: swa-kdcllc-prod,
// Standard SKU, tagged azd-service-name=web) before this template is deployed.
resource staticWebApp 'Microsoft.Web/staticSites@2023-01-01' existing = {
  name: '${abbrs.webSitesStaticSites}${environmentName}'
}

// The tech blog's own Static Web App. The Deploy workflow uploads blog/dist to it; the owner binds
// the custom domain by hand (docs/blog-self-hosting.md), so there is no custom-domain resource.
resource blogStaticWebApp 'Microsoft.Web/staticSites@2023-01-01' = {
  name: '${abbrs.webSitesStaticSites}blog-${environmentName}'
  location: blogLocation
  tags: tags
  sku: {
    name: 'Free'
    tier: 'Free'
  }
  properties: {
    allowConfigFileUpdates: true
    stagingEnvironmentPolicy: 'Disabled'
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

// Named sender for proposal emails from the outreach admin. The domain's built-in
// DoNotReply sender (contact form) is left as it is.
resource outreachSender 'Microsoft.Communication/emailServices/domains/senderUsernames@2023-04-01' = if (!empty(outreachSenderUsername)) {
  parent: emailDomain
  name: toLower(outreachSenderUsername)
  properties: {
    username: toLower(outreachSenderUsername)
    displayName: empty(outreachSenderDisplayName) ? outreachSenderUsername : outreachSenderDisplayName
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

// Optional read-only access to the analytics tables, scoped to this storage account only.
resource dataReaderAssignment 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (!empty(dataReaderPrincipalId)) {
  scope: storageAccount
  name: guid(storageAccount.id, dataReaderPrincipalId, storageTableDataReaderRoleId)
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', storageTableDataReaderRoleId)
    principalId: dataReaderPrincipalId
    principalType: dataReaderPrincipalType
  }
}

output AZURE_LOCATION string = location
output AZURE_TENANT_ID string = tenant().tenantId

output AZURE_STATIC_WEB_APP_NAME string = staticWebApp.name
output AZURE_STATIC_WEB_APP_URL string = 'https://${staticWebApp.properties.defaultHostname}'
@secure()
output AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN string = staticWebApp.listSecrets().properties.apiKey

output AZURE_BLOG_STATIC_WEB_APP_NAME string = blogStaticWebApp.name

output communicationServiceName string = communicationService.name
output storageAccountName string = storageAccount.name
output mailFrom string = 'DoNotReply@${emailDomainName}'
output outreachMailFrom string = empty(outreachSenderUsername) ? '' : '${toLower(outreachSenderUsername)}@${emailDomainName}'
output emailDomainVerificationRecords object = emailDomain.properties.verificationRecords
