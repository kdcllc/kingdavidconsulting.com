/**
 * Microsoft Graph integration for sending emails via a shared inbox.
 * Requires Azure Entra ID app registration with:
 * - Mail.Send permission (application scope)
 * - Service principal credentials (client ID + secret or certificate)
 *
 * Environment variables:
 * - GRAPH_TENANT_ID: Azure AD tenant ID
 * - GRAPH_CLIENT_ID: App registration client ID
 * - GRAPH_CLIENT_SECRET: App registration client secret
 * - GRAPH_SENDER_EMAIL: Shared mailbox sender address
 * - GRAPH_RECIPIENT_EMAIL: Inbox recipient address (usually same as sender for shared box)
 */

/**
 * Result of a Graph API call
 */
export interface GraphResult {
  success: true;
  messageId: string;
} | {
  success: false;
  error: string;
  statusCode?: number;
}

/**
 * Get a Microsoft Graph access token using client credentials flow.
 * Requires GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET environment variables.
 */
export const getGraphAccessToken = async (): Promise<string | null> => {
  const tenantId = process.env.GRAPH_TENANT_ID;
  const clientId = process.env.GRAPH_CLIENT_ID;
  const clientSecret = process.env.GRAPH_CLIENT_SECRET;

  if (!tenantId || !clientId || !clientSecret) {
    console.error('Graph authentication not configured. Set GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET.');
    return null;
  }

  try {
    const tokenEndpoint = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
    const response = await fetch(tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
        scope: 'https://graph.microsoft.com/.default',
      }).toString(),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Graph token request failed:', response.statusText, error);
      return null;
    }

    const data = (await response.json()) as { access_token?: string };
    return data.access_token ?? null;
  } catch (error) {
    console.error('Graph token fetch error:', error);
    return null;
  }
};

/**
 * Send an email via Microsoft Graph.
 * Uses the sendMail endpoint: POST /users/{id}/sendMail
 */
export const sendEmailViaGraph = async (
  subject: string,
  htmlBody: string,
  toEmail: string,
  fromEmail: string,
): Promise<GraphResult> => {
  const token = await getGraphAccessToken();
  if (!token) {
    return { success: false, error: 'Failed to obtain Graph access token' };
  }

  try {
    const graphEndpoint = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(fromEmail)}/sendMail`;
    const messagePayload = {
      message: {
        subject,
        body: {
          contentType: 'HTML',
          content: htmlBody,
        },
        toRecipients: [
          {
            emailAddress: {
              address: toEmail,
            },
          },
        ],
        from: {
          emailAddress: {
            address: fromEmail,
          },
        },
      },
      saveToSentItems: 'true',
    };

    const response = await fetch(graphEndpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messagePayload),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Graph sendMail failed:', response.statusText, error);
      return {
        success: false,
        error: `Graph sendMail failed: ${response.statusText}`,
        statusCode: response.status,
      };
    }

    // Extract message ID from response (if available) or return a generic success
    const messageId = `graph-${Date.now()}`;
    return { success: true, messageId };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Graph sendMail error:', message);
    return { success: false, error: `Graph sendMail error: ${message}` };
  }
};

/**
 * Mock Graph client for development/testing.
 * Simulates successful email delivery without calling the real Graph API.
 */
export const sendEmailViaGraphMock = async (
  subject: string,
  htmlBody: string,
  toEmail: string,
  fromEmail: string,
): Promise<GraphResult> => {
  console.log(`[MockGraph] Sending email: ${subject} to ${toEmail}`);
  return {
    success: true,
    messageId: `mock-${Date.now()}`,
  };
};

/**
 * Get the configured sender email from environment variables.
 */
export const getGraphSenderEmail = (): string | null => {
  return process.env.GRAPH_SENDER_EMAIL || null;
};

/**
 * Get the configured recipient email (usually same as sender for shared inbox).
 */
export const getGraphRecipientEmail = (): string | null => {
  return process.env.GRAPH_RECIPIENT_EMAIL || process.env.GRAPH_SENDER_EMAIL || null;
};
