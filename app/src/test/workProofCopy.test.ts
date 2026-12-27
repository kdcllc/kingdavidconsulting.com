import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { faqsByPath } from '../content/faqs';
import { siteRoutes } from '../site/routes';
import { defined } from './defined';

const WORK_DESCRIPTION =
  'Inspect our work: what our embedded engineers deliver, open-source projects on GitHub, ministries we have served, and past client logos.';
const WORK_FAQ_ANSWER =
  'We do not publish case studies or results that we cannot verify, so this page shows only what teams can inspect today: what our embedded engineers deliver, our open-source projects on GitHub, the ministries we have served, and logos from previous client engagements and related delivery experience. Teams who want to see how we work can start with the Diagnostic Sprint.';
// Split so a repo-wide search for the retired sentence does not match this guard itself.
const OLD_PHRASE = ['organizations', 'we have', 'delivered for'].join(' ');

const publicFile = (name: string) => readFileSync(resolve(__dirname, '../../public', name), 'utf8');

describe('work proof copy', () => {
  it('pins the /work route description exactly', () => {
    expect(siteRoutes.find((r) => r.path === '/work')?.description).toBe(WORK_DESCRIPTION);
  });

  it('pins the first /work FAQ answer exactly', () => {
    expect(defined(defined(faqsByPath['/work'])[0]).answer).toBe(WORK_FAQ_ANSWER);
  });

  it.each(['llms.txt', 'sitemap.json', 'info.md'])('%s no longer carries the old /work sentence', (name) => {
    expect(publicFile(name)).not.toContain(OLD_PHRASE);
    expect(publicFile(name)).toContain(WORK_DESCRIPTION);
  });
});
