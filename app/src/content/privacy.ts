import { COMPANY_NAME, POSTAL_ADDRESS } from './company';

export type PrivacySection = {
  heading: string;
  paragraphs: string[];
};

/** Paragraph text rendered as a link to /contact on the privacy page. */
export const PRIVACY_CONTACT_LINK_TEXT = 'contact form';

export const PRIVACY_UPDATED = '2026-12-31';

export const PRIVACY_SECTIONS: readonly PrivacySection[] = [
  {
    heading: 'Who we are',
    paragraphs: [`This site is run by ${COMPANY_NAME}, ${POSTAL_ADDRESS}.`, 'For any privacy question, use the contact form.'],
  },
  {
    heading: 'What we collect',
    paragraphs: [
      'Information you give us through any form on the site, such as a contact, waitlist or other form. For example, your name, email, organization details, your answers and messages.',
      'How you found us: referral and campaign tags in the link you followed.',
      'Technical data: a salted hash of your IP address, used for abuse prevention and rate limiting, and usage analytics.',
      'Business contact details we hold for outreach: name, work email and organization. Each outreach email carries an unsubscribe link.',
    ],
  },
  {
    heading: 'Website analytics',
    paragraphs: [
      'We count page views on kingdavidconsulting.com and tech.kingdavidconsulting.com with our own service on Microsoft Azure. It uses no cookies and no local storage.',
      'For each page view we store the page path, the referring site, campaign tags, approximate location (country, region and city, from a database lookup of your IP address; the IP address itself is not stored), device type, browser and operating system, and a visitor code. The code is derived from your IP address and browser with a secret that changes daily and is deleted after two days, so visits cannot be linked across days.',
      'Individual page-view records are deleted automatically once they are 90 days old, by a daily clean-up. Only daily totals, with no visitor codes, are kept longer.',
      'IP geolocation by DB-IP (https://db-ip.com), licensed under CC BY 4.0.',
    ],
  },
  {
    heading: 'Why we use it',
    paragraphs: [
      'We use it to reply to you, assess fit, schedule calls and run the site securely.',
      'We never sell personal data or share it for others’ marketing.',
    ],
  },
  {
    heading: 'Legal bases',
    paragraphs: ['We rely on your consent where you give it, and on our legitimate interest in replying to business enquiries.'],
  },
  {
    heading: 'Where it is stored and who processes it',
    paragraphs: [
      'Data is stored with Microsoft in the United States.',
      'We use Microsoft services to send email and to measure how the site is used.',
      'The usage-measurement service is Microsoft Clarity, on both kingdavidconsulting.com and tech.kingdavidconsulting.com. It records clicks, scrolling and page interactions, and may set cookies.',
    ],
  },
  {
    heading: 'How long we keep it',
    paragraphs: [
      'We keep personal data for up to 24 months after our last contact with you, then delete it, unless the law requires longer.',
    ],
  },
  {
    heading: 'Your rights',
    paragraphs: [
      `You can ask to access, correct or delete your personal data through the contact form or by post to ${POSTAL_ADDRESS}. We reply within 30 days.`,
      'This includes requests made under the GDPR and the CCPA.',
    ],
  },
  {
    heading: 'Marketing',
    paragraphs: [
      'Any newsletter needs a separate opt-in.',
      `Every marketing email carries an unsubscribe link and our postal address, ${POSTAL_ADDRESS}.`,
    ],
  },
  {
    heading: 'Changes to this notice',
    paragraphs: ['We may update this notice. Changes are posted on this page with a new update date.'],
  },
];
