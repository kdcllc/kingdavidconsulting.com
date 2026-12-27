import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '../entry-server';
import { CONTENT_DATES } from './contentDates';
import { renderHeadTags } from './head';
import { htmlToMarkdown } from './markdown';
import { ADMIN_ROUTE, CONTACT_STATUS_ROUTES, NOT_FOUND_ROUTE, SITE_ORIGIN, siteRoutes } from './routes';
import type { SiteRoute } from './types';

const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

/** Today in the later of local time and UTC, so a date written on either calendar is accepted. */
const today = (): string => {
  const now = new Date();
  const local = isoDay(new Date(now.getTime() - now.getTimezoneOffset() * 60_000));
  return local > isoDay(now) ? local : isoDay(now);
};

const expectContentDate = (updated: string): void => {
  expect(updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  // Rejects dates that do not exist: they are invalid or roll over to another day.
  const parsed = new Date(`${updated}T00:00:00Z`);
  expect(Number.isNaN(parsed.getTime())).toBe(false);
  expect(isoDay(parsed)).toBe(updated);
  expect(updated >= '2024-01-01').toBe(true);
  expect(updated <= today(), `${updated} is in the future`).toBe(true);
};

/** The rendered `<title>` text, decoded as scripts/prerender.mjs does. */
const renderedTitle = (route: SiteRoute): string => {
  const match = /<title>([\s\S]*?)<\/title>/.exec(renderHeadTags(route));
  if (!match?.[1]) throw new Error(`rendered head for ${route.path} has no <title>`);
  return match[1]
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
};

/** SHA-256 of the markdown that scripts/prerender.mjs writes for the route. */
const markdownHash = (route: SiteRoute): string => {
  const markdown = htmlToMarkdown(render(route.path), {
    url: `${SITE_ORIGIN}${route.path === '/' ? '/' : route.path}`,
    title: renderedTitle(route),
    description: route.description,
  });
  return createHash('sha256').update(markdown).digest('hex');
};

describe('CONTENT_DATES', () => {
  it('has exactly one entry per siteRoutes path', () => {
    expect(Object.keys(CONTENT_DATES).sort()).toEqual(siteRoutes.map((r) => r.path).sort());
  });

  it.each(siteRoutes)('$path has a valid date that the route carries', (route) => {
    const entry = CONTENT_DATES[route.path];
    expect(entry).toBeDefined();
    expectContentDate(entry!.updated);
    expect(route.updated).toBe(entry!.updated);
  });

  it.each(siteRoutes)('$path content matches its recorded hash', (route) => {
    const hash = markdownHash(route);
    expect(
      hash,
      `Content of ${route.path} changed: in app/src/site/contentDates.ts set its sha256 to '${hash}' and set updated to today's date.`,
    ).toBe(CONTENT_DATES[route.path]?.sha256);
  });

  it.each([NOT_FOUND_ROUTE, ...CONTACT_STATUS_ROUTES, ADMIN_ROUTE])('noindex $path has its own valid date and no entry', (route) => {
    expect(route.noindex).toBe(true);
    expect(Object.keys(CONTENT_DATES)).not.toContain(route.path);
    expectContentDate(route.updated);
  });
});

describe('route registry', () => {
  afterEach(() => {
    vi.doUnmock('./contentDates.ts');
    vi.resetModules();
  });

  it('throws at load when an indexable route has no CONTENT_DATES entry', async () => {
    vi.resetModules();
    vi.doMock('./contentDates.ts', () => ({ CONTENT_DATES: {} }));
    await expect(import('./routes')).rejects.toThrow('no CONTENT_DATES entry for /');
  });
});
