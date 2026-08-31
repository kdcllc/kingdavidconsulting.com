import {
  contactTopics,
  type ContactApiResponse,
  type ContactFormChallenge,
  type ContactFormSubmission,
  type ContactTopic,
} from '../types/contactForm';

export const isContactTopic = (value: string): value is ContactTopic =>
  contactTopics.includes(value as ContactTopic);

export const generateContactChallenge = (): ContactFormChallenge => {
  const first = Math.floor(Math.random() * 9) + 2;
  const second = Math.floor(Math.random() * 9) + 1;
  return {
    prompt: `What is ${first} + ${second}?`,
    answer: first + second,
  };
};

const normalizeText = (value: string | undefined, fallback = ''): string =>
  (value ?? fallback).toString().trim();

export const normalizeContactSubmission = (
  input: Partial<ContactFormSubmission>,
): ContactFormSubmission => ({
  name: normalizeText(input.name),
  email: normalizeText(input.email),
  phone: normalizeText(input.phone),
  company: normalizeText(input.company),
  topic: isContactTopic(input.topic ?? '') ? input.topic! : contactTopics[0],
  message: normalizeText(input.message),
  antiSpamAnswer: Number(input.antiSpamAnswer ?? NaN),
});

export const validateContactSubmission = (
  input: Partial<ContactFormSubmission>,
  challengeAnswer: number,
): { valid: true; payload: ContactFormSubmission } | { valid: false; message: string } => {
  const payload = normalizeContactSubmission(input);

  if (!payload.name) {
    return { valid: false, message: 'Please enter your name.' };
  }

  if (!/^\S+@\S+\.\S+$/.test(payload.email)) {
    return { valid: false, message: 'Please enter a valid work email.' };
  }

  if (!payload.phone) {
    return { valid: false, message: 'Please enter your phone number.' };
  }

  if (!payload.company) {
    return { valid: false, message: 'Please enter your company.' };
  }

  if (!isContactTopic(payload.topic)) {
    return { valid: false, message: 'Please select a valid inquiry topic.' };
  }

  if (payload.message.length < 20) {
    return { valid: false, message: 'Please add a little more detail about your project or challenge.' };
  }

  if (!Number.isFinite(payload.antiSpamAnswer) || Number(payload.antiSpamAnswer) !== challengeAnswer) {
    return { valid: false, message: 'Please answer the anti-spam check correctly.' };
  }

  return { valid: true, payload };
};

export const getFallbackMessage = (result: ContactApiResponse): string => {
  if (!result.success && result.fallback) {
    return `We could not deliver the message automatically. Please email ${result.fallback.email} or call ${result.fallback.phone}.`;
  }

  return result.success ? result.message : result.message;
};
