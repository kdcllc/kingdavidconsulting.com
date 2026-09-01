/**
 * Fallback contact information displayed when inquiry submission succeeds
 * but email delivery fails (or is not configured).
 *
 * This ensures users always have a way to reach the company, even if
 * the automated notification pipeline has an issue.
 */

export interface FallbackContact {
  email: string;
  phone: string;
}

/**
 * Get the fallback contact information from environment or use defaults.
 */
export const getFallbackContact = (): FallbackContact => {
  return {
    email: process.env.FALLBACK_EMAIL || 'info@kingdavidconsulting.com',
    phone: process.env.FALLBACK_PHONE || '+1 (844) 900-KDCLLC',
  };
};

/**
 * Format fallback contact info as a response detail.
 */
export const formatFallbackContactForResponse = (): string => {
  const contact = getFallbackContact();
  return `If you don't hear from us soon, feel free to reach out directly: ${contact.email}`;
};
