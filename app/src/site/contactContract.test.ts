import { describe, expect, it } from 'vitest';
import {
  TOPICS,
  validateContact,
  CONTACT_ENDPOINT,
  CHALLENGE_ENDPOINT,
  CHALLENGE_TOKEN_FIELD,
  CHALLENGE_ANSWER_FIELD,
  CHALLENGE_LIMITS,
  parseChallengeAnswer,
  isChallengeResponse,
} from './contactContract';

describe('contactContract re-export', () => {
  it('resolves the shared contract at runtime', () => {
    expect(TOPICS).toHaveLength(9);
    expect(CONTACT_ENDPOINT).toBe('/api/contact');
    expect(validateContact({}).ok).toBe(false);
  });

  it('re-exports the challenge surface', () => {
    expect(CHALLENGE_ENDPOINT).toBe('/api/challenge');
    expect(CHALLENGE_TOKEN_FIELD).toBe('challengeToken');
    expect(CHALLENGE_ANSWER_FIELD).toBe('challengeAnswer');
    expect(CHALLENGE_LIMITS.minAgeMs).toBe(3000);
    expect(parseChallengeAnswer('7')).toBe(7);
    expect(isChallengeResponse({ question: 'q', token: 't' })).toBe(true);
  });
});
