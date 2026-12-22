export type SpamReason = 'spam_markup' | 'spam_link_in_name' | 'spam_links';

export const MAX_MESSAGE_LINKS = 2;

const HTML_TAG =
  /<\/?(?:(?:img|script|iframe|style|link|meta|form|div|span|br|strong|em|font)(?=[\s/>])|(?:a|b|i|u|p)(?=\/?>|\s+[a-z-]+\s*=))/i;
const BBCODE_TAG = /\[(?:\/?url|link|img)[\]=]/i;
const LINK = /(?:https?:\/\/|www\.)\S/gi;

function hasMarkup(text: string): boolean {
  return HTML_TAG.test(text) || BBCODE_TAG.test(text);
}

function countLinks(text: string): number {
  return text.match(LINK)?.length ?? 0;
}

export function spamReason(input: { name: string; company?: string; message: string }): SpamReason | null {
  const name = input.name ?? '';
  const company = input.company ?? '';
  const message = input.message ?? '';

  if (hasMarkup(name) || hasMarkup(company) || hasMarkup(message)) return 'spam_markup';
  if (countLinks(name) > 0 || countLinks(company) > 0) return 'spam_link_in_name';
  if (countLinks(message) > MAX_MESSAGE_LINKS) return 'spam_links';
  return null;
}
