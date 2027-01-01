// Proves the blog dependency rules fire: the real config is run over a throwaway fixture outside the repo.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const blog = resolve(import.meta.dirname, '..');
const cli = join(blog, 'node_modules/dependency-cruiser/bin/dependency-cruiser.mjs');

const FIXTURE = {
  'blog/tsconfig.json': '{ "compilerOptions": { "module": "ESNext", "moduleResolution": "Bundler" }, "include": ["src"] }',
  'blog/src/a.ts': "import { b } from './b';\nexport const a = () => b;\n",
  'blog/src/b.ts': "import { a } from './a';\nexport const b = () => a;\n",
  'blog/src/usesLib.ts': "import { secret } from '../../api/src/lib/secret';\nexport const lib = secret;\n",
  'blog/src/usesShared.ts': "import { contract } from '../../api/src/shared/contract';\nexport const shared = contract;\n",
  'api/src/lib/secret.ts': 'export const secret = 1;\n',
  'api/src/shared/contract.ts': 'export const contract = 1;\n',
};

type Violation = { from: string; to: string; rule: { name: string } };

describe('blog dependency rules on a broken fixture', () => {
  let root: string;
  let violations: Violation[];

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'kdc-arch-'));
    for (const [file, source] of Object.entries(FIXTURE)) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), source);
    }
    const run = spawnSync(process.execPath, [cli, 'src', '-c', join(blog, '.dependency-cruiser.cjs'), '--output-type', 'json'], {
      cwd: join(root, 'blog'),
      encoding: 'utf8',
    });
    violations = (JSON.parse(run.stdout) as { summary: { violations: Violation[] } }).summary.violations;
  }, 60_000);

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const rulesFrom = (file: string) => violations.filter((v) => v.from === file).map((v) => v.rule.name);

  it('reports a circular import', () => {
    expect(rulesFrom('src/a.ts')).toContain('adr-0001-no-circular');
  });

  it('reports an import of api/src/lib', () => {
    expect(rulesFrom('src/usesLib.ts')).toEqual(['adr-0001-blog-to-api-shared-only']);
  });

  it('allows an import of api/src/shared', () => {
    expect(rulesFrom('src/usesShared.ts')).toEqual([]);
  });
});
