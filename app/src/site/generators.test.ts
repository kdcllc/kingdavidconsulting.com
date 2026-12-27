import { describe, expect, it } from 'vitest';
import { htmlToMarkdown } from './markdown';
import { SITE_ORIGIN, siteRoutes } from './routes';
import { renderSitemapXml } from './sitemap';
import type { SiteRoute } from './types';
import { defined } from '../test/defined';

describe('renderSitemapXml', () => {
  const xml = renderSitemapXml(siteRoutes);
  const doc = new DOMParser().parseFromString(xml, 'application/xml');

  it('is well-formed XML', () => {
    expect(doc.querySelector('parsererror')).toBeNull();
    expect(doc.documentElement.localName).toBe('urlset');
    expect(doc.documentElement.namespaceURI).toBe('http://www.sitemaps.org/schemas/sitemap/0.9');
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
  });

  it('lists one absolute loc per route matching the routes', () => {
    const locs = Array.from(doc.getElementsByTagName('loc')).map((n) => n.textContent);
    expect(locs).toHaveLength(siteRoutes.length);
    for (const loc of locs) expect(loc).toMatch(/^https:\/\/kingdavidconsulting\.com(\/|\/[a-z0-9-]+)$/);
    expect(new Set(locs).size).toBe(siteRoutes.length);
    expect(locs[0]).toBe(`${SITE_ORIGIN}/`);
    expect(locs).toContain(`${SITE_ORIGIN}/about`);
  });

  it("uses each route's updated date as lastmod and valid priority/changefreq", () => {
    const lastmods = Array.from(doc.getElementsByTagName('lastmod')).map((n) => n.textContent);
    expect(lastmods).toEqual(siteRoutes.map((r) => r.updated));
    expect(doc.getElementsByTagName('priority')[0]?.textContent).toBe('1.0');
    expect(doc.getElementsByTagName('changefreq')[0]?.textContent).toBe('weekly');
  });

  it('writes each route its own date when dates differ', () => {
    const base = defined(siteRoutes[1]);
    const out = renderSitemapXml([
      { ...base, path: '/older', updated: '2025-03-04' },
      { ...base, path: '/newer', updated: '2026-07-08' },
    ]);
    const urls = Array.from(new DOMParser().parseFromString(out, 'application/xml').getElementsByTagName('url'));
    expect(
      urls.map((url) => [url.getElementsByTagName('loc')[0]?.textContent, url.getElementsByTagName('lastmod')[0]?.textContent]),
    ).toEqual([
      [`${SITE_ORIGIN}/older`, '2025-03-04'],
      [`${SITE_ORIGIN}/newer`, '2026-07-08'],
    ]);
  });

  it('omits noindex routes and escapes XML special characters', () => {
    const base = defined(siteRoutes[1]);
    const routes: SiteRoute[] = [
      { ...base, path: '/a&b' },
      { ...base, path: '/hidden', noindex: true },
    ];
    const out = renderSitemapXml(routes);
    expect(out).toContain('<loc>https://kingdavidconsulting.com/a&amp;b</loc>');
    expect(out).not.toContain('/hidden');
    expect(new DOMParser().parseFromString(out, 'application/xml').querySelector('parsererror')).toBeNull();
  });

  it('renders an empty urlset for no routes', () => {
    const out = renderSitemapXml([]);
    expect(new DOMParser().parseFromString(out, 'application/xml').getElementsByTagName('url')).toHaveLength(0);
  });
});

describe('htmlToMarkdown', () => {
  const meta = { url: 'https://kingdavidconsulting.com/x', title: 'My Title', description: 'My description.' };

  it('nests FAQ questions one level below the FAQ section heading', () => {
    const md = htmlToMarkdown(
      '<main><section><h2>Frequently asked questions</h2><details open><summary>Q one?</summary><p>A one.</p></details></section></main>',
      meta,
    );
    expect(md).toContain('\n### Frequently asked questions\n');
    expect(md).toContain('\n#### Q one?\n\nA one.');
  });

  it('emits the header with title, URL and description', () => {
    const md = htmlToMarkdown('<main><p>Hi</p></main>', meta);
    expect(md.startsWith('# My Title\n\nURL: https://kingdavidconsulting.com/x\n\nMy description.\n\n')).toBe(true);
    expect(md.endsWith('Hi\n')).toBe(true);
  });

  it('shifts heading levels down by one (h1 -> ##, h2 -> ###, capped at 6)', () => {
    const md = htmlToMarkdown('<main><h1>One</h1><h2>Two</h2><h3>Three</h3><h6>Six</h6></main>', meta);
    expect(md).toContain('\n## One\n');
    expect(md).toContain('\n### Two\n');
    expect(md).toContain('\n#### Three\n');
    expect(md).toContain('\n###### Six\n');
  });

  it('converts unordered and ordered lists', () => {
    const md = htmlToMarkdown('<main><ul><li>a</li><li>b</li></ul><ol><li>x</li><li>y</li></ol></main>', meta);
    expect(md).toContain('- a\n- b');
    expect(md).toContain('1. x\n2. y');
  });

  it('makes relative links absolute and keeps absolute/mailto links', () => {
    const md = htmlToMarkdown(
      '<main><p><a href="/about">About</a> <a href="https://example.com/z">Ext</a> <a href="mailto:a@b.co">Mail</a> <a href="#top">Anchor</a></p></main>',
      meta,
    );
    expect(md).toContain('[About](https://kingdavidconsulting.com/about)');
    expect(md).toContain('[Ext](https://example.com/z)');
    expect(md).toContain('[Mail](mailto:a@b.co)');
    expect(md).not.toContain('](#');
    expect(md).not.toContain('](/');
    expect(md).toContain('Anchor');
  });

  it('renders bold and emphasis', () => {
    const md = htmlToMarkdown('<main><p><strong>b</strong> <em>i</em></p></main>', meta);
    expect(md).toContain('**b** *i*');
  });

  it('strips script, style, iframe, nav, footer and form content', () => {
    const md = htmlToMarkdown(
      '<nav>NAVTEXT</nav><main><p>Keep</p><script>SCRIPTTEXT()</script><style>.x{}</style><iframe src="https://x.test">IFRAMETEXT</iframe><form>FORMTEXT</form></main><footer>FOOTERTEXT</footer>',
      meta,
    );
    expect(md).toContain('Keep');
    for (const gone of ['NAVTEXT', 'SCRIPTTEXT', 'IFRAMETEXT', 'FORMTEXT', 'FOOTERTEXT', 'x.test']) expect(md).not.toContain(gone);
  });

  it('strips nav and footer nested inside main', () => {
    const md = htmlToMarkdown('<main><nav>INNERNAV</nav><p>Body</p><footer>INNERFOOT</footer></main>', meta);
    expect(md).toContain('Body');
    expect(md).not.toContain('INNERNAV');
    expect(md).not.toContain('INNERFOOT');
  });

  it('uses only <main> when present, ignoring content outside it', () => {
    const md = htmlToMarkdown('<header>OUTSIDE</header><main><p>Inside</p></main>', meta);
    expect(md).toContain('Inside');
    expect(md).not.toContain('OUTSIDE');
  });

  it('handles empty input without throwing and yields only the header', () => {
    expect(htmlToMarkdown('', meta)).toBe('# My Title\n\nURL: https://kingdavidconsulting.com/x\n\nMy description.\n\n\n');
  });
});
