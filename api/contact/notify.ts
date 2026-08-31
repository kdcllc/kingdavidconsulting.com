/**
 * Notification handler for contact inquiries.
 * Composes HTML email from inquiry data and sends via Microsoft Graph.
 */

import type { ContactRequest } from './types';
import { sendEmailViaGraph, sendEmailViaGraphMock, getGraphSenderEmail, getGraphRecipientEmail } from './graph';
import { updateInquiryStatus } from './persist';

export interface NotificationResult {
  success: true;
  messageId: string;
  status: 'notified';
} | {
  success: false;
  error: string;
  status: 'delivery_failed';
}

/**
 * Format an inquiry as an HTML email body.
 */
const formatInquiryAsHtml = (inquiry: ContactRequest, sourceIp: string, inquiryId: string): string => {
  return `
<html>
  <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
    <h2>New Contact Inquiry</h2>
    <p><strong>Inquiry ID:</strong> ${inquiryId}</p>
    <p><strong>Submitted from:</strong> ${sourceIp}</p>
    
    <hr style="border: none; border-top: 1px solid #ddd; margin: 1.5rem 0;" />
    
    <h3>Contact Information</h3>
    <ul style="list-style: none; padding: 0;">
      <li><strong>Name:</strong> ${escapeHtml(inquiry.name)}</li>
      <li><strong>Email:</strong> <a href="mailto:${escapeHtml(inquiry.email)}">${escapeHtml(inquiry.email)}</a></li>
      <li><strong>Phone:</strong> ${escapeHtml(inquiry.phone)}</li>
      <li><strong>Company:</strong> ${escapeHtml(inquiry.company)}</li>
    </ul>
    
    <h3>Inquiry Details</h3>
    <ul style="list-style: none; padding: 0;">
      <li><strong>Topic:</strong> ${escapeHtml(inquiry.topic)}</li>
    </ul>
    
    <h3>Message</h3>
    <p>${escapeHtml(inquiry.message).replace(/\n/g, '<br />')}</p>
    
    <hr style="border: none; border-top: 1px solid #ddd; margin: 1.5rem 0;" />
    
    <p style="color: #666; font-size: 0.9rem;">
      This is an automated inquiry from the King David Consulting website contact form.
      Reply directly to the contact information above to respond to the inquiry.
    </p>
  </body>
</html>
`;
};

/**
 * Escape HTML special characters to prevent injection.
 */
const escapeHtml = (text: string): string => {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (char) => map[char]);
};

/**
 * Send a notification for a new inquiry.
 * Composes HTML email and sends via Graph, then updates inquiry status.
 */
export const sendInquiryNotification = async (
  inquiry: ContactRequest,
  inquiryId: string,
  sourceIp: string,
  partitionKey: string,
  rowKey: string,
): Promise<NotificationResult> => {
  try {
    const senderEmail = getGraphSenderEmail();
    const recipientEmail = getGraphRecipientEmail();

    if (!senderEmail || !recipientEmail) {
      return {
        success: false,
        error: 'Graph sender or recipient email not configured',
        status: 'delivery_failed',
      };
    }

    const subject = `New Inquiry: ${inquiry.topic} from ${inquiry.name}`;
    const htmlBody = formatInquiryAsHtml(inquiry, sourceIp, inquiryId);

    // Use mock Graph for development, real Graph in production
    const useMock = process.env.GRAPH_USE_MOCK === 'true' || !process.env.GRAPH_CLIENT_ID;
    const sendFn = useMock ? sendEmailViaGraphMock : sendEmailViaGraph;

    const graphResult = await sendFn(subject, htmlBody, recipientEmail, senderEmail);

    if (!graphResult.success) {
      return {
        success: false,
        error: graphResult.error,
        status: 'delivery_failed',
      };
    }

    // Update inquiry status to 'notified'
    const updateResult = await updateInquiryStatus(partitionKey, rowKey, 'notified');
    if (!updateResult.success) {
      console.warn(`Failed to update inquiry status after notification: ${updateResult.error}`);
      // Don't fail the whole operation; the email was sent successfully
    }

    return {
      success: true,
      messageId: graphResult.messageId,
      status: 'notified',
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      error: `Notification error: ${message}`,
      status: 'delivery_failed',
    };
  }
};
