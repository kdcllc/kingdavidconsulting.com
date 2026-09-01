import type { ContactRequest } from './types';
import { isValidEmail, isValidPhone } from './contract';

export interface ValidationResult {
  valid: true;
  value: ContactRequest;
}

export interface ValidationError {
  valid: false;
  field: string;
  message: string;
}

export type ValidationOutcome = ValidationResult | ValidationError;

const validateString = (value: unknown, fieldName: string, minLength = 1, maxLength = 500): ValidationError | null => {
  if (typeof value !== 'string') {
    return { valid: false, field: fieldName, message: `${fieldName} must be a string.` };
  }

  const trimmed = value.trim();
  if (trimmed.length < minLength) {
    return { valid: false, field: fieldName, message: `${fieldName} is required.` };
  }

  if (trimmed.length > maxLength) {
    return { valid: false, field: fieldName, message: `${fieldName} must not exceed ${maxLength} characters.` };
  }

  return null;
};

export const validateContactRequest = (input: unknown): ValidationOutcome => {
  const record = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;

  const nameError = validateString(record.name, 'Name', 1, 100);
  if (nameError) return nameError;

  if (!isValidEmail(record.email as string)) {
    return { valid: false, field: 'email', message: 'A valid work email is required.' };
  }

  const phoneValue = typeof record.phone === 'string' ? record.phone : '';
  if (!isValidPhone(phoneValue)) {
    return { valid: false, field: 'phone', message: 'A valid phone number is required.' };
  }

  const companyError = validateString(record.company, 'Company', 1, 100);
  if (companyError) return companyError;

  const messageError = validateString(record.message, 'Message', 20, 2000);
  if (messageError) return messageError;

  if (!['Azure AI and agents', 'Data readiness and governance', 'Responsible AI and adoption', 'Azure migration and modernization', '.NET modernization', 'Azure cost optimization', 'Microsoft Copilot', 'Technology for ministries and nonprofits', 'Not sure yet'].includes(record.topic as string)) {
    return { valid: false, field: 'topic', message: 'Please select a valid inquiry topic.' };
  }

  return {
    valid: true,
    value: {
      name: (record.name as string).trim(),
      email: (record.email as string).trim().toLowerCase(),
      phone: (record.phone as string).trim(),
      company: (record.company as string).trim(),
      topic: record.topic as any,
      message: (record.message as string).trim(),
      antiSpamAnswer: Number(record.antiSpamAnswer ?? NaN),
    },
  };
};
