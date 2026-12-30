import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import { RouteHead } from '../utils/seo';
import { ogImageAltFor, ogImageFor, renderHeadTags } from './head';
import { jsonLdForRoute } from './jsonLd';
import { ADMIN_ROUTE, CONTACT_STATUS_ROUTES, NOT_FOUND_ROUTE, getRoute, siteRoutes } from './routes';

const ALT = 'King David Consulting LLC crown logo beside sunlit Jerusalem stone arches, a walled citadel and gold circuit lines';
const INDEX_ROBOTS = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
const PRELOAD = {
  'data-route-head': '',
  rel: 'preload',
  as: 'image',
  href: '/images/jerusalem-bg.webp',
  type: 'image/webp',
  fetchpriority: 'high',
};
const NOINDEX = [NOT_FOUND_ROUTE, ...CONTACT_STATUS_ROUTES, ADMIN_ROUTE];
const ALL = [...siteRoutes, ...NOINDEX];

const parse = (head: string) => new DOMParser().parseFromString(`<!doctype html><head>${head}</head>`, 'text/html');
const attrs = (el: Element) => Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]));
const contents = (doc: Document, sel: string) => [...doc.querySelectorAll(sel)].map((el) => el.getAttribute('content'));
const preloads = (doc: Document) => [...doc.querySelectorAll('link[rel="preload"]')].map(attrs);

describe('share image alt text', () => {
  it('is at most 120 characters', () => {
    expect(ALT.length).toBeLessThanOrEqual(120);
  });

  it('keeps the default description for / and noindex routes', () => {
    for (const route of [getRoute('/')!, ...NOINDEX]) expect(ogImageAltFor(route), route.path).toBe(ALT);
  });

  it('keeps the default description for a custom ogImage', () => {
    const route = getRoute('/sample-deliverables')!;
    expect(ogImageAltFor({ ...route, ogImage: '/images/custom.png' })).toBe(ALT);
  });

  it('describes a generated title card by ogTitle, or else title', () => {
    const route = getRoute('/sample-deliverables')!;
    expect(ogImageAltFor({ ...route, ogTitle: 'Social title' })).toBe('Social title — King David Consulting title card');
    const bare = { ...route, title: 'Page title' };
    delete bare.ogTitle;
    expect(ogImageAltFor(bare)).toBe('Page title — King David Consulting title card');
  });

  it.each(ALL)('follows og:image and twitter:image on $path', (route) => {
    const doc = parse(renderHeadTags(route));
    const alt = route.path === '/' || route.noindex ? ALT : `${route.ogTitle ?? route.title} — King David Consulting title card`;
    expect(contents(doc, 'meta[property="og:image:alt"]')).toEqual([alt]);
    expect(contents(doc, 'meta[name="twitter:image:alt"]')).toEqual([alt]);
    expect(doc.querySelector('meta[property="og:image"]')?.nextElementSibling?.getAttribute('property')).toBe('og:image:alt');
    expect(doc.querySelector('meta[name="twitter:image"]')?.nextElementSibling?.getAttribute('name')).toBe('twitter:image:alt');
  });
});

describe('ogImageFor', () => {
  it('uses the default image for / and noindex routes, even with an explicit ogImage', () => {
    for (const route of [getRoute('/')!, ...NOINDEX]) {
      expect(ogImageFor({ ...route, ogImage: '/images/custom.png' }), route.path).toBe('/images/og-default.png');
    }
  });

  it('derives the image from the path, unless the route sets ogImage', () => {
    const route = getRoute('/sample-deliverables')!;
    expect(ogImageFor(route)).toBe('/images/og/sample-deliverables.png');
    expect(ogImageFor({ ...route, ogImage: '/images/custom.png' })).toBe('/images/custom.png');
  });

  it.each(ALL)('gives og:image and twitter:image the absolute URL on $path', (route) => {
    const doc = parse(renderHeadTags(route));
    const url = `https://kingdavidconsulting.com${ogImageFor(route)}`;
    expect(contents(doc, 'meta[property="og:image"]')).toEqual([url]);
    expect(contents(doc, 'meta[name="twitter:image"]')).toEqual([url]);
  });
});

describe('robots directives', () => {
  it.each(siteRoutes.filter((r) => !r.noindex))('allows full previews on $path', (route) => {
    expect(contents(parse(renderHeadTags(route)), 'meta[name="robots"]')).toEqual([INDEX_ROBOTS]);
  });

  it.each(NOINDEX)('stays "noindex, follow" on $path', (route) => {
    expect(route.noindex).toBe(true);
    expect(contents(parse(renderHeadTags(route)), 'meta[name="robots"]')).toEqual(['noindex, follow']);
  });
});

describe('hero preload', () => {
  it.each(ALL)('is emitted only for the home route ($path)', (route) => {
    expect(preloads(parse(renderHeadTags(route)))).toEqual(route.path === '/' ? [PRELOAD] : []);
  });

  describe('on client navigation', () => {
    afterEach(() => {
      document.head.querySelectorAll('[data-route-head]').forEach((el) => el.remove());
    });

    const Nav = () => {
      const navigate = useNavigate();
      return (
        <button type="button" onClick={() => navigate('/services')}>
          go
        </button>
      );
    };

    it('is removed when leaving / for /services', () => {
      render(
        <MemoryRouter initialEntries={['/']}>
          <Nav />
          <RouteHead />
        </MemoryRouter>,
      );
      expect(preloads(document)).toEqual([PRELOAD]);
      fireEvent.click(screen.getByRole('button', { name: 'go' }));
      expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toContain('/services');
      expect(preloads(document)).toEqual([]);
    });
  });
});

describe('app/index.html head block', () => {
  const block = indexHtml.split('<!--head:start-->')[1]?.split('<!--head:end-->')[0] ?? '';
  const doc = parse(block);

  it('carries the alt text, robots directives and hero preload', () => {
    expect(contents(doc, 'meta[property="og:image:alt"]')).toEqual([ALT]);
    expect(contents(doc, 'meta[name="twitter:image:alt"]')).toEqual([ALT]);
    expect(contents(doc, 'meta[name="robots"]')).toEqual([INDEX_ROBOTS]);
    expect(preloads(doc)).toEqual([PRELOAD]);
  });

  it('has JSON-LD equal to the home route output', () => {
    const scripts = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent ?? ''));
    expect(scripts).toEqual(jsonLdForRoute(getRoute('/')!));
  });

  it('matches the rendered home head tag for tag', () => {
    const shape = (d: Document) =>
      [...d.head.children].map((el) => ({
        tag: el.tagName,
        attrs: attrs(el),
        text: el.tagName === 'SCRIPT' ? JSON.parse(el.textContent ?? '') : el.textContent,
      }));
    expect(shape(doc)).toEqual(shape(parse(renderHeadTags(getRoute('/')!))));
  });
});
