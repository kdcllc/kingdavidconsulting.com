export const contactTopics = [
  'Azure AI and agents',
  'Data readiness and governance',
  'Responsible AI and adoption',
  'Azure migration and modernization',
  '.NET modernization',
  'Azure cost optimization',
  'Microsoft Copilot',
  'Technology for ministries and nonprofits',
  'Not sure yet',
] as const;

export type ContactTopic = (typeof contactTopics)[number];

export interface ContactFormSubmission {
  name: string;
  email: string;
  phone: string;
  company: string;
  topic: ContactTopic;
  message: string;
  antiSpamAnswer: number;
}

export interface ContactFormChallenge {
  prompt: string;
  answer: number;
}

export interface ContactApiSuccess {
  success: true;
  message: string;
  redirectUrl?: string;
  data?: {
    inquiryId?: string;
  };
  /** False when the inquiry was saved but the notification email did not send. */
  delivered?: boolean;
  /** Present when delivered is false, so the UI can offer a direct contact path. */
  fallback?: {
    email: string;
    phone: string;
  };
}

export interface ContactApiFailure {
  success: false;
  code: 'validation_error' | 'rate_limited' | 'delivery_failed' | 'server_error';
  message: string;
  details?: string[];
  fallback?: {
    email: string;
    phone: string;
  };
}

export type ContactApiResponse = ContactApiSuccess | ContactApiFailure;
