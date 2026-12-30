import { describe, expect, it } from 'vitest';
import { siteRoutes } from '../site/routes';
import { blogPostsByPath } from './blogPosts';

describe('blog posts', () => {
  it('covers every service page and /agent-kit with one to three posts', () => {
    const expected = [...siteRoutes.filter((r) => r.kind === 'service').map((r) => r.path), '/agent-kit'];
    expect(Object.keys(blogPostsByPath).sort()).toEqual(expected.sort());
    for (const [path, posts] of Object.entries(blogPostsByPath)) {
      expect(posts.length, path).toBeGreaterThanOrEqual(1);
      expect(posts.length, path).toBeLessThanOrEqual(3);
      for (const post of posts) {
        expect(post.url).toMatch(/^https:\/\/tech\.kingdavidconsulting\.com\/[a-z0-9-]+$/);
        expect(post.title.length).toBeGreaterThan(0);
      }
    }
  });
});
