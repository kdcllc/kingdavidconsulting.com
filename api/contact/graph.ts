/**
 * Microsoft Graph integration for sending emails via a shared inbox.
 * Requires Azure Entra ID app registration with:
 * - Mail.Send permission (APPLICATION scope) with admin consent granted
 * - Service principal credentials (client ID + secret value)
 *
 * Environment variables:
 * - GRAPH_TENANT_ID: Azure AD tenant ID
 * - GRAPH_CLIENT_ID: App registration client ID
 * - GRAPH_CLIENT_SECRET: App registration client secret VALUE (not the secret ID)
 * - GRAPH_SENDER_EMAIL: Licensed mailbox the mail is sent as
 * - GRAPH_RECIPIENT_EMAIL: Inbox recipient address (usually same as sender for shared box)
 * - GRAPH_USE_MOCK: set to 'true' ONLY for local development; never in Azure
 */

/**
 * Result of a Graph API call
 */
export type GraphResult = {
  success: true;
  messageId: string;
} | {
  success: false;
  error: string;
  statusCode?: number;
};

/**
 * The environment variables required to talk to Graph.
 * Sender/recipient are validated separately by the notification layer.
 */
const REQUIRED_GRAPH_VARS = ['GRAPH_TENANT_ID', 'GRAPH_CLIENT_ID', 'GRAPH_CLIENT_SECRET'] as const;

/**
 * Return the names of any Graph credentials that are missing from the environment.
 * An empty array means the app is configured to send real mail.
 */
export const getMissingGraphConfig = (): string[] =>
  REQUIRED_GRAPH_VARS.filter((name) => !process.env[name]);

/**
 * True when every Graph credential is present.
 */
export const isGraphConfigured = (): boolean => getMissingGraphConfig().length === 0;

/**
 * The mock mailer must be opted into explicitly. Missing credentials are an
 * error, never a silent downgrade to "pretend we sent it".
 */
export const shouldUseMockGraph = (): boolean => process.env.GRAPH_USE_MOCK === 'true';

/**
 * Pull the Graph error code out of an error response body so logs and
 * inquiry records name the actual failure (AADSTS7000215, ErrorSendAsDenied, ...).
 */
const describeGraphError = (status: number, statusText: string, body: string): string => {
  let detail = body.trim();

  try {
    const parsed = JSON.parse(body) as {
      error?: string | { code?: string; message?: string };
      error_description?: string;
    };

    if (typeof parsed.error === 'object' && parsed.error) {
      detail = [parsed.error.code, parsed.error.message].filter(Boolean).join(': ') || detail;
    } else if (typeof parsed.error === 'string') {
      detail = [parsed.error, parsed.error_description].filter(Boolean).join(': ');
    }
  } catch {
    // Body was not JSON; fall back to the raw text.
  }

  return `${status} ${statusText}${detail ? ` - ${detail.slice(0, 600)}` : ''}`;
};

/**
 * Get a Microsoft Graph access token using client credentials flow.
 * Requires GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET environment variables.
 */
export const getGraphAccessToken = async (): Promise<{ token: string } | { error: string }> => {
  const missing = getMissingGraphConfig();
  if (missing.length > 0) {
    return { error: `Graph authentication not configured. Missing: ${missing.join(', ')}.` };
  }

  const tenantId = process.env.GRAPH_TENANT_ID as string;
  const clientId = process.env.GRAPH_CLIENT_ID as string;
  const clientSecret = process.env.GRAPH_CLIENT_SECRET as string;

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
      const body = await response.text();
      const error = `Graph token request failed: ${describeGraphError(response.status, response.statusText, body)}`;
      console.error(error);
      return { error };
    }

    const data = (await response.json()) as { access_token?: string };
    if (!data.access_token) {
      const error = 'Graph token response did not contain an access_token.';
      console.error(error);
      return { error };
    }

    return { token: data.access_token };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Graph token fetch error:', message);
    return { error: `Graph token fetch error: ${message}` };
  }
};

/**
 * Send an email via Microsoft Graph.
 * Uses the sendMail endpoint: POST /users/{id}/sendMail
 *
 * The mail is sent AS `fromEmail` by virtue of the endpoint path; we do not set
 * an explicit `from` on the message, which Exchange rejects with ErrorSendAsDenied
 * unless the app also holds send-as rights on the mailbox.
 */
export const sendEmailViaGraph = async (
  subject: string,
  htmlBody: string,
  toEmail: string,
  fromEmail: string,
  replyToEmail?: string,
): Promise<GraphResult> => {
  const tokenResult = await getGraphAccessToken();
  if ('error' in tokenResult) {
    return { success: false, error: tokenResult.error };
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
        ...(replyToEmail
          ? { replyTo: [{ emailAddress: { address: replyToEmail } }] }
          : {}),
      },
      saveToSentItems: true,
    };

    const response = await fetch(graphEndpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${tokenResult.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messagePayload),
    });

    if (!response.ok) {
      const body = await response.text();
      const error = `Graph sendMail failed: ${describeGraphError(response.status, response.statusText, body)}`;
      console.error(error);
      return {
        success: false,
        error,
        statusCode: response.status,
      };
    }

    // sendMail returns 202 Accepted with an empty body; correlate on the request id.
    const messageId = response.headers.get('request-id') ?? `graph-${Date.now()}`;
    return { success: true, messageId };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Graph sendMail error:', message);
    return { success: false, error: `Graph sendMail error: ${message}` };
  }
};

/**
 * Mock Graph client for local development and tests.
 * Only reachable when GRAPH_USE_MOCK is explicitly 'true'.
 */
export const sendEmailViaGraphMock = async (
  subject: string,
  _htmlBody: string,
  toEmail: string,
  _fromEmail: string,
  _replyToEmail?: string,
): Promise<GraphResult> => {
  console.log(`[MockGraph] GRAPH_USE_MOCK=true - not sending. Subject: ${subject} to ${toEmail}`);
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
