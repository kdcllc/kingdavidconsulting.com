// Gap guards for goal backlog-jan-2027: tasks 10 (blog architecture gate) and 11 (alt text).
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const path = (rel: string) => resolve(import.meta.dirname, rel);
type Rule = { name: string; severity: string };
const { forbidden } = createRequire(import.meta.url)(path('../.dependency-cruiser.cjs')) as { forbidden: Rule[] };

describe('blog dependency rules', () => {
  it.each(['adr-0001-no-circular', 'adr-0001-blog-to-api-shared-only', 'adr-0001-blog-not-to-app', 'adr-0001-not-to-unresolvable'])(
    'has %s as an error',
    (name) => {
      expect(forbidden.find((r) => r.name === name)?.severity).toBe('error');
    },
  );
  it('runs in the shared verify action', () => {
    const action = readFileSync(path('../../.github/actions/verify/action.yml'), 'utf8');
    expect(action).toMatch(/working-directory: blog\s+run: npm run arch|run: npm run arch\s+working-directory: blog/);
  });
});

describe('post image alt text', () => {
  const posts = path('../content/posts');

  it('has no "Figure N: <post title>" import placeholder left', () => {
    const files = readdirSync(posts).filter((f) => f.endsWith('.md'));
    const placeholders = files.flatMap((file) => {
      const text = readFileSync(resolve(posts, file), 'utf8');
      const title = /^title:\s*(.+)$/m
        .exec(text)![1]!
        .trim()
        .replace(/^(['"])(.*)\1$/, '$2');
      return [...text.matchAll(/!\[Figure \d+: ([^\]]*)\]/g)].filter((m) => m[1] === title).map((m) => `${file}: ${m[0]}`);
    });
    expect(files.length).toBeGreaterThan(0);
    expect(placeholders).toEqual([]);
  });
});
