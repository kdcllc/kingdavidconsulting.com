/**
 * Anti-spam: Simple arithmetic challenge to prevent automated bot submissions.
 * The client generates the challenge, sends the answer with the submission.
 * The API validates that an answer was provided (basic sanity check).
 * Rate limiting (enforced per IP) provides additional protection.
 */

export interface ChallengeValidation {
  valid: true;
} | {
  valid: false;
  reason: 'missing_answer' | 'invalid_answer';
}

/**
 * Validate that an anti-spam answer was provided and is a finite number.
 * This is a lightweight check; rate limiting is the primary abuse protection.
 */
export const validateChallengeAnswer = (submittedAnswer: unknown): ChallengeValidation => {
  if (!Number.isFinite(submittedAnswer)) {
    return { valid: false, reason: submittedAnswer === undefined ? 'missing_answer' : 'invalid_answer' };
  }

  return { valid: true };
};
