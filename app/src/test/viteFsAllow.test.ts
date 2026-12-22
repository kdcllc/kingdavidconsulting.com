// @vitest-environment node
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { isFileServingAllowed, resolveConfig, type ResolvedConfig } from 'vite';

// Guards app/vite.config.ts server.fs: the dev server may serve the shared
// contact contract from ../api/src/shared, but nothing else under api/, and
// Vite's default deny list (.env, *.pem, ...) must stay in force.
const appRoot = resolve(import.meta.dirname, '../..');
const repoRoot = resolve(appRoot, '..');
const configFile = resolve(appRoot, 'vite.config.ts');

const fsUrl = (absPath: string) => `/@fs${absPath}`;

describe('vite server.fs allow/deny', () => {
  let config: ResolvedConfig;

  beforeAll(async () => {
    config = await resolveConfig({ configFile, root: appRoot, logLevel: 'silent' }, 'serve');
  }, 30_000);

  it('keeps strict file serving on', () => {
    expect(config.server.fs.strict).toBe(true);
  });

  it('allows the shared contact contract', () => {
    expect(isFileServingAllowed(config, fsUrl(resolve(repoRoot, 'api/src/shared/contract.ts')))).toBe(true);
  });

  it('does not allow other api/ files such as local.settings.json', () => {
    expect(isFileServingAllowed(config, fsUrl(resolve(repoRoot, 'api/local.settings.json')))).toBe(false);
  });

  it('keeps the default deny list (app/.env) in force', () => {
    expect(isFileServingAllowed(config, fsUrl(resolve(appRoot, '.env')))).toBe(false);
  });
});
