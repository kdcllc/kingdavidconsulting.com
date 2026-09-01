import { contactTopics, type ContactApiFailure, type ContactApiResponse, type ContactRequest } from './types';

const normalizeText = (value: unknown, fallback = ''): string =>
  (typeof value === 'string' ? value : fallback).trim();

export const isValidEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export const isValidPhone = (value: string | undefined | null): boolean => {
  if (typeof value !== 'string') {
    return false;
  }

  return value.replace(/[^\d]/g, '').length >= 7;
};

export const normalizeContactRequest = (input: unknown): ContactRequest => {
  const record = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const topic = typeof record.topic === 'string' && contactTopics.includes(record.topic as typeof contactTopics[number])
    ? record.topic as typeof contactTopics[number]
    : contactTopics[0];

  return {
    name: normalizeText(record.name),
    email: normalizeText(record.email),
    phone: normalizeText(record.phone),
    company: normalizeText(record.company),
    topic,
    message: normalizeText(record.message),
    antiSpamAnswer: Number(record.antiSpamAnswer ?? Number.NaN),
  };
};

export const assertContactRequest = (
  input: unknown,
): { valid: true; value: ContactRequest } | { valid: false; code: ContactApiFailure['code']; message: string; details?: string[] } => {
  const request = normalizeContactRequest(input);
  const details: string[] = [];

  if (!request.name) {
    details.push('Name is required.');
  }

  if (!isValidEmail(request.email)) {
    details.push('A valid work email is required.');
  }

  if (!isValidPhone(request.phone)) {
    details.push('A valid phone number is required.');
  }

  if (!request.company) {
    details.push('Company is required.');
  }

  if (!request.message || request.message.length < 20) {
    details.push('Message must be at least 20 characters long.');
  }

  if (!Number.isFinite(request.antiSpamAnswer)) {
    details.push('Anti-spam answer is required.');
  }

  if (details.length > 0) {
    return {
      valid: false,
      code: 'validation_error',
      message: 'The inquiry could not be validated.',
      details,
    };
  }

  return { valid: true, value: request };
};

export const createSuccessResponse = (
  message = 'Thanks for your inquiry. We will be in touch soon.',
  data?: { inquiryId?: string },
  delivery?: { delivered: boolean; fallback?: ContactApiFailure['fallback'] },
): ContactApiResponse => ({
  success: true,
  message,
  redirectUrl: '/contact/thank-you',
  data,
  ...(delivery ? { delivered: delivery.delivered, fallback: delivery.fallback } : {}),
});

export const createFailureResponse = (
  code: ContactApiFailure['code'],
  message: string,
  details?: string[],
  fallback?: ContactApiFailure['fallback'],
): ContactApiResponse => ({
  success: false,
  code,
  message,
  details,
  fallback,
});
