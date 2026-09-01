import { assertContactRequest, createFailureResponse, createSuccessResponse } from './contract';
import { validateContactRequest } from './validate';
import { validateChallengeAnswer } from './spam';
import { checkRateLimit } from './rateLimit';
import { persistInquiry } from './persist';
import { sendInquiryNotification } from './notify';
import { getFallbackContact } from './fallback';

const fallbackContact = getFallbackContact();

/**
 * Extract client IP from request (works with Azure Static Web Apps, proxies, etc.)
 */
const getClientIp = (req: any): string => {
  return (
    req.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.headers?.['x-client-ip'] ||
    req.headers?.['cf-connecting-ip'] ||
    req.connection?.remoteAddress ||
    'unknown'
  );
};

const contactHandler = async (context: any, req: any) => {
  try {
    if (!req || req.method !== 'POST') {
      return {
        status: 405,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createFailureResponse('validation_error', 'Only POST requests are accepted.')),
      };
    }

    // Check rate limiting
    const clientIp = getClientIp(req);
    const rateLimitCheck = checkRateLimit(clientIp);
    if (!rateLimitCheck.allowed) {
      context?.log?.(`Rate limit exceeded for IP: ${clientIp}`);
      return {
        status: 429,
        headers: { 'Content-Type': 'application/json', 'Retry-After': String(rateLimitCheck.retryAfterSeconds) },
        body: JSON.stringify(
          createFailureResponse(
            'rate_limited',
            `Too many inquiries. Please try again in ${rateLimitCheck.retryAfterSeconds} seconds.`,
            undefined,
            fallbackContact,
          ),
        ),
      };
    }

    // Parse and validate request body
    const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body ?? {};
    
    // First pass: detailed validation with field-level errors
    const validationResult = validateContactRequest(payload);
    if (!validationResult.valid) {
      return {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          createFailureResponse('validation_error', validationResult.message, [validationResult.message], fallbackContact),
        ),
      };
    }

    // Validate anti-spam answer
    const spamCheck = validateChallengeAnswer(validationResult.value.antiSpamAnswer);
    if (!spamCheck.valid) {
      return {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          createFailureResponse('validation_error', 'Please answer the anti-spam question.', undefined, fallbackContact),
        ),
      };
    }

    const request = validationResult.value;
    const now = new Date().toISOString();

    // Persist valid inquiry to Table Storage
    const persistResult = await persistInquiry(request, clientIp, now);
    if (!persistResult.success) {
      context?.log?.(`[ContactForm] Persistence error: ${persistResult.error}`);
      return {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          createFailureResponse('server_error', 'Failed to save your inquiry. Please try again later.', undefined, fallbackContact),
        ),
      };
    }

    const inquiryId = persistResult.inquiryId;
    const [partitionKey, rowKey] = inquiryId.split('-').slice(0, 1).length === 1 
      ? [`${new Date(now).getUTCFullYear()}-${String(new Date(now).getUTCMonth() + 1).padStart(2, '0')}`, inquiryId]
      : [inquiryId, ''];

    context?.log?.(
      `[ContactForm] Inquiry persisted: ${inquiryId} from ${request.name} (${request.email}) - IP: ${clientIp}`,
    );

    // Send notification via Graph (non-blocking; failure doesn't prevent success response)
    const notificationResult = await sendInquiryNotification(
      request,
      inquiryId,
      clientIp,
      partitionKey,
      inquiryId, // Use inquiryId as rowKey (matches persist.ts creation)
    );

    if (!notificationResult.success) {
      context?.log?.(
        `[ContactForm] Notification delivery failed for ${inquiryId}: ${notificationResult.error}`,
      );
      // Note: We still return 200 because the inquiry was persisted successfully
      // The fallback contact info helps users reach out directly
    }

    return {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        createSuccessResponse('Thanks for your inquiry. We will be in touch soon.', { inquiryId }),
      ),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Something went wrong while processing the inquiry.';
    context?.log?.(`[ContactForm] Error: ${message}`, error);
    return {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createFailureResponse('server_error', message, undefined, fallbackContact)),
    };
  }
};

export default contactHandler;
module.exports = async function (context: any, req: any): Promise<any> {
  try {
    return await contactHandler(context, req);
  } catch (error) {
    context.log.error('Error in contact handler:', error);
    return {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createFailureResponse('server_error', 'Internal server error', undefined, fallbackContact))
    };
  }
};

