import { describe, expect, it } from 'vitest';
import { escapeHtml } from './escape';
import { rss } from './feeds';
import { jsonLdScript } from './jsonld';
import { readingMinutes, renderMarkdown } from './markdown';
import { wrap } from './og';

const context = { imagesDir: '/nonexistent', file: 'x.md' };

describe('escapeHtml', () => {
  it('escapes markup characters and removes control characters', () => {
    expect(escapeHtml(`<a href="x">&'\u0001`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
  });

  it('keeps JSON-LD from closing its script element', () => {
    expect(jsonLdScript({ a: '</script>' })).not.toContain('</script><');
    expect(jsonLdScript({ a: '</script>' })).toContain('\\u003c/script>');
  });
});

describe('markdown', () => {
  it('counts words outside code blocks and rounds reading time up', async () => {
    const { words } = await renderMarkdown('one two `three`\n\n```\nfour five six\n```\n', context);
    expect(words).toBe(3);
    expect(readingMinutes(220)).toBe(1);
    expect(readingMinutes(221)).toBe(2);
    expect(readingMinutes(0)).toBe(1);
  });

  it('drops script URLs', async () => {
    const { html } = await renderMarkdown('[x](javascript:alert(1)) [m](mailto:a@example.com)', context);
    expect(html).not.toContain('javascript:');
    expect(html).toContain('href="mailto:a@example.com"');
  });

  it.each(['<br>', '<br/>', '<br />', '<BR>'])('renders %s as a line break in a table cell and a paragraph', async (tag) => {
    const { html } = await renderMarkdown(`| h |\n| - |\n| a${tag}b |\n\nc${tag}d`, context);
    expect(html).toMatch(/<td>a<br>\s*b<\/td>/);
    expect(html).toMatch(/<p>c<br>\s*d<\/p>/);
  });

  it('still drops all other raw HTML', async () => {
    const { html } = await renderMarkdown(
      'a <script>x</script> <b>x</b> <br onclick="x"> z\n\n| h |\n| - |\n| <b>x</b><br onclick="x"> |',
      context,
    );
    expect(html).not.toMatch(/<script|<b>|<br|onclick/i);
  });

  it('wraps tables in focusable regions labelled by position and heading', async () => {
    const table = '| a |\n| - |\n| 1 |';
    const { html } = await renderMarkdown(`${table}\n\n## Costs\n\n${table}`, context);
    expect(html.match(/<div [^>]*><table>/g)).toEqual([
      '<div class="table-scroll" role="region" tabindex="0" aria-label="Table 1"><table>',
      '<div class="table-scroll" role="region" tabindex="0" aria-label="Table 2: Costs"><table>',
    ]);
  });

  it('labels a table from a bold-only caption, numbering nested tables in document order', async () => {
    const table = '| a |\n| - |\n| 1 |';
    const quoted = table.replace(/^/gm, '> ');
    const { html } = await renderMarkdown(`${quoted}\n\n**Table 9 – Patterns**\n\n${table}\n\n**See** this\n\n${table}`, context);
    expect([...html.matchAll(/aria-label="([^"]*)"/g)].map((match) => match[1])).toEqual(['Table 1', 'Table 9 – Patterns', 'Table 3']);
  });

  it('leaves a post without tables unchanged', async () => {
    const { html } = await renderMarkdown('## Costs\n\n**Bold**\n\ntext', context);
    expect(html).toBe('<h2 id="costs"><a href="#costs">Costs</a></h2>\n<p><strong>Bold</strong></p>\n<p>text</p>');
  });

  it('keeps h6 at h6 when demoting', async () => {
    const { html } = await renderMarkdown('# A\n\n###### F', context);
    expect(html).toContain('<h6 id="f">');
  });
});

describe('feeds and share text', () => {
  it('keeps the 20 newest posts', () => {
    const posts = Array.from({ length: 25 }, (_, i) => ({
      file: '',
      body: '',
      fm: { title: 'T', description: 'd', slug: `p${i}`, datePublished: '2026-01-01', tags: [], relatedServices: [] },
    }));
    expect(rss(posts).match(/<item>/g)).toHaveLength(20);
  });

  it('wraps long titles to three lines', () => {
    const lines = wrap('word '.repeat(40));
    expect(lines).toHaveLength(3);
    expect(lines[2]?.endsWith('…')).toBe(true);
  });
});
