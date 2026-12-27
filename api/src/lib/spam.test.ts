import { describe, expect, it } from 'vitest';
import { MAX_MESSAGE_LINKS, spamReason } from './spam.js';

const msg = (message: string) => spamReason({ name: 'Jane', company: 'Contoso', message });

describe('spamReason markup', () => {
  it.each([
    '<a href="x">hi</a>',
    '<A HREF=http://x.com>hi</A>',
    '<script>alert(1)</script>',
    'bye</a>',
    'line<br/>break',
    '<b>bold</b>',
    '<p class=x>para',
    '<i>it</i>',
    '[URL=http://x.com]click[/URL]',
    '[url]x[/url]',
    '[img]x[/img]',
    '[link=x]',
  ])('flags %s in the message', (message) => {
    expect(msg(message)).toBe('spam_markup');
  });

  it('flags markup in name and company', () => {
    expect(spamReason({ name: '<b>x</b>', message: 'hello' })).toBe('spam_markup');
    expect(spamReason({ name: 'Jane', company: '<div>', message: 'hello' })).toBe('spam_markup');
  });
});

describe('spamReason links', () => {
  it('flags a link in name or company', () => {
    expect(spamReason({ name: 'visit http://x.com', message: 'hello' })).toBe('spam_link_in_name');
    expect(spamReason({ name: 'Jane', company: 'www.x.com', message: 'hello' })).toBe('spam_link_in_name');
  });

  it('allows exactly 2 links and flags 3', () => {
    expect(MAX_MESSAGE_LINKS).toBe(2);
    expect(msg('see http://a.com and https://b.com')).toBeNull();
    expect(msg('see http://a.com and https://b.com and www.c.com')).toBe('spam_links');
  });

  it('matches uppercase schemes', () => {
    expect(msg('HTTP://a.com HTTPS://b.com WWW.c.com')).toBe('spam_links');
    expect(spamReason({ name: 'WWW.x.com', message: 'hi' })).toBe('spam_link_in_name');
  });

  it('does not count a bare scheme or www. with nothing after', () => {
    expect(msg('http:// https:// www. ')).toBeNull();
  });
});

describe('spamReason ordering and defaults', () => {
  it('markup wins over links', () => {
    expect(msg('<a href="x">a</a> http://a.com http://b.com http://c.com')).toBe('spam_markup');
    expect(spamReason({ name: 'http://x.com', message: '<br/>' })).toBe('spam_markup');
  });

  it('link in name wins over message links', () => {
    expect(spamReason({ name: 'http://x.com', message: 'http://a.com http://b.com http://c.com' })).toBe('spam_link_in_name');
  });

  it.each([
    ['clean', { name: 'Jane', message: 'hello' }, null],
    ['markup', { name: 'Jane', message: '<br/>' }, 'spam_markup'],
    ['link in name', { name: 'www.x.com', message: 'hello' }, 'spam_link_in_name'],
    ['too many links', { name: 'Jane', message: 'www.a.com www.b.com www.c.com' }, 'spam_links'],
  ])('treats a missing company as empty (%s)', (_label, input, expected) => {
    expect(spamReason(input)).toBe(expected);
    expect(spamReason({ ...input, company: '' })).toBe(expected);
  });
});

describe('spamReason clean cases', () => {
  it.each([
    'a < b > c',
    'a<b and c>d',
    'Jane Doe <jane@contoso.com>',
    'List<string>',
    'Task<IActionResult>',
    '<T>',
    'if x<i > 0',
    'reach me at jane@contoso.com',
    'Hello, can we talk? Thanks! (soon) - Jane; ok.',
    '[/img] and [/link]',
  ])('allows %s in the message', (message) => {
    expect(msg(message)).toBeNull();
  });

  it('allows an email-style name', () => {
    expect(spamReason({ name: 'Jane Doe <jane@contoso.com>', message: 'hello' })).toBeNull();
  });
});
