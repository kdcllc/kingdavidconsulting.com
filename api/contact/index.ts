import { createFailureResponse, createSuccessResponse } from './contract';
import { validateContactRequest } from './validate';
import { validateChallengeAnswer } from './spam';
import { checkRateLimit, checkDurableRateLimit, type RateLimitDecision } from './rateLimit';
import { persistInquiry } from './persist';
import { sendInquiryNotification } from './notify';
import { getFallbackContact } from './fallback';

const fallbackContact = getFallbackContact();

const OCTET = '(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IPV4 = new RegExp(`^${OCTET}(\\.${OCTET}){3}$`);
const IPV6 = /^[0-9a-fA-F:]{2,45}$/;

/** `[2001:db8::1]:443` or `203.0.113.9:443` -> the address without the port. */
const stripPort = (value: string): string => {
  const bracketed = /^\[(.+)\](?::\d+)?$/.exec(value);
  if (bracketed) {
    return bracketed[1];
  }

  // Only strip a trailing :port from IPv4. A bare IPv6 is full of colons, and
  // trimming its last group would corrupt the address.
  const ipv4WithPort = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(value);
  return ipv4WithPort ? ipv4WithPort[1] : value;
};

/**
 * Only accept something that actually looks like an address, so a forged header
 * cannot inject arbitrary text into the rate-limit key, the stored record, or
 * the notification email.
 */
const sanitizeIp = (value: unknown): string | null => {
  if (typeof value !== 'string') {
    return null;
  }

  const candidate = stripPort(value.split(',')[0]?.trim() ?? '');
  if (!candidate) {
    return null;
  }

  return IPV4.test(candidate) || IPV6.test(candidate) ? candidate : null;
};

/**
 * Extract the client IP.
 *
 * x-azure-socketip / x-azure-clientip are stamped by the Azure front end and
 * cannot be forged by the caller; x-forwarded-for can be, so it is the last
 * resort and is only used for best-effort rate limiting.
 */
const getClientIp = (req: any): string => {
  const headers = req?.headers ?? {};

  return (
    sanitizeIp(headers['x-azure-socketip']) ??
    sanitizeIp(headers['x-azure-clientip']) ??
    sanitizeIp(headers['x-forwarded-for']) ??
    sanitizeIp(req?.connection?.remoteAddress) ??
    'unknown'
  );
};

/**
 * context.log is callable and also carries .error on the v3 worker, but not in
 * every host version - fall back to the plain logger rather than throwing.
 */
const logError = (context: any, message: string): void => {
  if (typeof context?.log?.error === 'function') {
    context.log.error(message);
    return;
  }
  context?.log?.(message);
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

    // Rate limiting: the in-memory check is a free fast path, the durable check
    // is the one that actually holds across consumption-plan instances.
    const clientIp = getClientIp(req);
    let rateLimitCheck: RateLimitDecision = checkRateLimit(clientIp);
    if (rateLimitCheck.allowed) {
      rateLimitCheck = await checkDurableRateLimit(clientIp, (message) => context?.log?.(message));
    }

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
    let payload: unknown;
    try {
      payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body ?? {};
    } catch {
      return {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          createFailureResponse('validation_error', 'The request body must be valid JSON.', undefined, fallbackContact),
        ),
      };
    }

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

    const { inquiryId, partitionKey, rowKey } = persistResult;

    context?.log?.(
      `[ContactForm] Inquiry persisted: ${inquiryId} from ${request.name} (${request.email}) - IP: ${clientIp}`,
    );

    // Send notification via Graph. The inquiry is already durable, so a delivery
    // failure does not lose data - but it is reported to the caller rather than
    // being swallowed behind a clean 200.
    const notificationResult = await sendInquiryNotification(
      request,
      inquiryId,
      clientIp,
      partitionKey,
      rowKey,
    );

    if (!notificationResult.success) {
      logError(
        context,
        `[ContactForm] Notification delivery FAILED for ${inquiryId}: ${notificationResult.error}`,
      );

      return {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          createSuccessResponse(
            'Thanks for your inquiry. We saved it, but our email notification did not go through - please also reach us directly using the contact details below.',
            { inquiryId },
            { delivered: false, fallback: fallbackContact },
          ),
        ),
      };
    }

    return {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        createSuccessResponse('Thanks for your inquiry. We will be in touch soon.', { inquiryId }, { delivered: true }),
      ),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Something went wrong while processing the inquiry.';
    context?.log?.(`[ContactForm] Error: ${message}`, error);
    return {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        createFailureResponse('server_error', 'Something went wrong while processing the inquiry.', undefined, fallbackContact),
      ),
    };
  }
};

export default contactHandler;

module.exports = contactHandler;
module.exports.default = contactHandler;
