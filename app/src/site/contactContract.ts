export {
  TOPICS,
  DEFAULT_TOPIC,
  LIMITS,
  HONEYPOT_FIELD,
  CONTACT_ENDPOINT,
  STATUS,
  normalizeEmail,
  isEmail,
  validateContact,
  isHoneypotFilled,
  isTopicId,
} from '../../../api/src/shared/contract.ts'
export type {
  TopicId,
  ContactInput,
  FieldError,
  ContactErrors,
  ApiResponse,
  ValidationResult,
} from '../../../api/src/shared/contract.ts'
