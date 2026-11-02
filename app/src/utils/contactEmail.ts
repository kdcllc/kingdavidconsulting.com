const contactRecipient = 'inquiries@kingdavidconsulting.com';

export const buildContactEmailLink = (subject: string, body: string) => {
  return `mailto:${contactRecipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};