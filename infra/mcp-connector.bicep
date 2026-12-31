// Claude lead connector: its own Function App (Flex Consumption, Linux, Node 22) that serves the
// MCP server at https://<app>.azurewebsites.net/mcp. Deployed by .github/workflows/deploy.yml on
// every push to master (idempotent), after the site itself is deployed. Safe to re-run.
//
// It reuses the storage account that infra/main.bicep creates in the same resource group:
// the leads tables, the mcpauth token table, the Functions host storage, and a private
// `mcp-deploy` blob container for the code package. No role assignments are needed: the app
// reads the storage connection string from its settings, like the site's API does.
targetScope = 'resourceGroup'

@description('Region for the connector. Defaults to the resource group region; the workflow passes the storage account region.')
param location string = resourceGroup().location

@description('Name of the environment (tag only).')
param environmentName string = 'kdcllc-prod'

@description('Site origin that signs users in (the OAuth authorization server).')
param siteOrigin string = 'https://kingdavidconsulting.com'

@description('GitHub App ID for the blog tools. Empty leaves them reporting "not set up".')
param githubAppId string = ''

@description('Installation ID of the GitHub App on this repository')
param githubAppInstallationId string = ''

@description('Owner of the repository the blog tools write to')
param githubRepoOwner string = ''

@description('Name of the repository the blog tools write to')
param githubRepoName string = ''

@secure()
@description('GitHub App private key (PEM)')
param githubAppPrivateKey string = ''

// Same name rule as infra/main.bicep, so this finds the existing account in the same group.
var abbrs = loadJsonContent('./abbreviations.json')
var suffix = uniqueString(resourceGroup().id)
var storageAccountName = '${abbrs.storageStorageAccounts}${suffix}'
var appName = 'func-mcp-${suffix}'
var planName = 'plan-mcp-${suffix}'
var deployContainerName = 'mcp-deploy'
var tags = {
  'azd-env-name': environmentName
}

resource storageAccount 'Microsoft.Storage/storageAccounts@2023-01-01' existing = {
  name: storageAccountName
}

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-01-01' existing = {
  parent: storageAccount
  name: 'default'
}

resource deployContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-01-01' = {
  parent: blobService
  name: deployContainerName
  properties: {
    publicAccess: 'None'
  }
}

var storageConnectionString = 'DefaultEndpointsProtocol=https;AccountName=${storageAccount.name};AccountKey=${storageAccount.listKeys().keys[0].value};EndpointSuffix=${environment().suffixes.storage}'

resource plan 'Microsoft.Web/serverfarms@2024-04-01' = {
  name: planName
  location: location
  tags: tags
  kind: 'functionapp'
  sku: {
    tier: 'FlexConsumption'
    name: 'FC1'
  }
  properties: {
    reserved: true
  }
}

resource functionApp 'Microsoft.Web/sites@2024-04-01' = {
  name: appName
  location: location
  tags: union(tags, { 'azd-service-name': 'mcp' })
  kind: 'functionapp,linux'
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      minTlsVersion: '1.2'
      ftpsState: 'Disabled'
      appSettings: [
        { name: 'AzureWebJobsStorage', value: storageConnectionString }
        { name: 'DEPLOYMENT_STORAGE_CONNECTION_STRING', value: storageConnectionString }
        { name: 'STORAGE_CONNECTION_STRING', value: storageConnectionString }
        { name: 'SITE_ORIGIN', value: siteOrigin }
        { name: 'GITHUB_APP_ID', value: githubAppId }
        { name: 'GITHUB_APP_INSTALLATION_ID', value: githubAppInstallationId }
        { name: 'GITHUB_REPO_OWNER', value: githubRepoOwner }
        { name: 'GITHUB_REPO_NAME', value: githubRepoName }
        { name: 'GITHUB_APP_PRIVATE_KEY', value: githubAppPrivateKey }
      ]
    }
    functionAppConfig: {
      deployment: {
        storage: {
          type: 'blobContainer'
          value: '${storageAccount.properties.primaryEndpoints.blob}${deployContainerName}'
          authentication: {
            type: 'StorageAccountConnectionString'
            storageAccountConnectionStringName: 'DEPLOYMENT_STORAGE_CONNECTION_STRING'
          }
        }
      }
      scaleAndConcurrency: {
        maximumInstanceCount: 40
        instanceMemoryMB: 2048
      }
      runtime: {
        name: 'node'
        version: '22'
      }
    }
  }
  dependsOn: [
    deployContainer
  ]
}

output functionAppName string = functionApp.name
output mcpResourceUrl string = 'https://${functionApp.properties.defaultHostName}/mcp'
