// @vitest-environment node
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Guards the dependency-cruiser rule sets from task 09: the named rules must exist and fail the build (severity error).
type Rule = { name: string; severity: string; to?: unknown };
const require = createRequire(import.meta.url);
const load = (rel: string): { forbidden: Rule[] } => require(resolve(import.meta.dirname, rel)) as { forbidden: Rule[] };

const app = load('../../.dependency-cruiser.cjs');
const api = load('../../../api/.dependency-cruiser.cjs');
const rule = (cfg: { forbidden: Rule[] }, name: string) => cfg.forbidden.find((r) => r.name === name);

describe('app dependency rules', () => {
  it.each(['no-circular', 'app-to-api-shared-only'])('has %s as an error', (name) => {
    expect(rule(app, name)?.severity).toBe('error');
  });
  it('restricts api imports to the shared contract', () => {
    expect(JSON.stringify(rule(app, 'app-to-api-shared-only')?.to)).toContain('api/src/shared/');
  });
  it('has no rule below error severity', () => {
    expect(app.forbidden.filter((r) => r.severity !== 'error')).toEqual([]);
  });
});

describe('api dependency rules', () => {
  it.each(['no-circular', 'shared-not-to-lib', 'lib-sdk-types-only', 'not-to-unresolvable'])('has %s as an error', (name) => {
    expect(rule(api, name)?.severity).toBe('error');
  });
  it('has no rule below error severity', () => {
    expect(api.forbidden.filter((r) => r.severity !== 'error')).toEqual([]);
  });
});
