import { describe, expect, it } from 'vitest';
import { htmlToMarkdown } from './markdown';

const meta = { url: 'https://example.test/x', title: 'T', description: 'D' };

describe('htmlToMarkdown images', () => {
  it('emits each image alt text, so a logo list names every client', () => {
    const md = htmlToMarkdown(
      '<main><ul><li><img src="/a.webp" alt="Acme logo"></li><li><img src="/b.webp" alt="Beta logo"></li></ul></main>',
      meta,
    );
    expect(md).toContain('- Acme logo\n- Beta logo');
  });

  it('emits nothing for decorative or alt-less images', () => {
    const md = htmlToMarkdown('<main><p>Before<img src="/a.webp" alt=""><img src="/b.webp">After</p></main>', meta);
    expect(md).toContain('BeforeAfter');
  });
});
