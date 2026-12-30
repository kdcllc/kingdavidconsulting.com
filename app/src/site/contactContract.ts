export {
  TOPICS,
  DEFAULT_TOPIC,
  LIMITS,
  HONEYPOT_FIELD,
  CONTACT_ENDPOINT,
  CHALLENGE_ENDPOINT,
  CHALLENGE_TOKEN_FIELD,
  CHALLENGE_ANSWER_FIELD,
  CHALLENGE_LIMITS,
  parseChallengeAnswer,
  isChallengeResponse,
  STATUS,
  validateContact,
  isTopicId,
  ATTRIBUTION_LIMITS,
  sanitizeAttribution,
} from '../../../api/src/shared/contract.ts';
export type { TopicId, FieldError, ContactErrors, ApiResponse, ContactAttribution } from '../../../api/src/shared/contract.ts';
