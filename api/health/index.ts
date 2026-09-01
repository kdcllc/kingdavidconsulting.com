/**
 * Deployment and configuration probe for the contact API.
 *
 * Reports WHICH settings are present, never their values, so a misconfigured
 * Function App can be diagnosed without reading app settings out of the portal.
 *
 * Protected with authLevel "function" - call it with the host key:
 *   curl "https://<app>.azurewebsites.net/api/health?code=<host key>"
 */

import { getMissingGraphConfig, shouldUseMockGraph, getGraphSenderEmail, getGraphRecipientEmail } from '../contact/graph';
import { getTableName } from '../contact/storage';
import { getRateLimitTableName } from '../contact/rateLimit';

const isSet = (name: string): boolean => Boolean(process.env[name]);

const healthHandler = async (context: any, _req: any): Promise<any> => {
  const missingGraphConfig = getMissingGraphConfig();
  const usingMock = shouldUseMockGraph();
  const senderEmail = getGraphSenderEmail();
  const recipientEmail = getGraphRecipientEmail();

  const storageConfigured = isSet('STORAGE_CONNECTION_STRING') || isSet('AZURE_STORAGE_CONNECTION_STRING');
  const emailReady = !usingMock && missingGraphConfig.length === 0 && Boolean(senderEmail) && Boolean(recipientEmail);

  const problems: string[] = [];
  if (usingMock) {
    problems.push('GRAPH_USE_MOCK is "true" - the mock mailer reports success without sending any email. Set it to "false".');
  }
  if (missingGraphConfig.length > 0) {
    problems.push(`Missing Graph app settings: ${missingGraphConfig.join(', ')}.`);
  }
  if (!senderEmail) {
    problems.push('GRAPH_SENDER_EMAIL is not set.');
  }
  if (!recipientEmail) {
    problems.push('Neither GRAPH_RECIPIENT_EMAIL nor GRAPH_SENDER_EMAIL is set.');
  }
  if (!storageConfigured) {
    problems.push('STORAGE_CONNECTION_STRING is not set - inquiries cannot be persisted.');
  }

  context?.log?.(`[Health] emailReady=${emailReady} problems=${problems.length}`);

  return {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(
      {
        status: emailReady && storageConfigured ? 'ok' : 'degraded',
        timestamp: new Date().toISOString(),
        email: {
          ready: emailReady,
          usingMock,
          // Addresses are published on the website already; the secret is never echoed.
          senderEmail,
          recipientEmail,
          missingSettings: missingGraphConfig,
        },
        storage: {
          configured: storageConfigured,
          contactTable: getTableName(),
          rateLimitTable: getRateLimitTableName(),
        },
        problems,
      },
      null,
      2,
    ),
  };
};

export default healthHandler;

module.exports = healthHandler;
module.exports.default = healthHandler;
