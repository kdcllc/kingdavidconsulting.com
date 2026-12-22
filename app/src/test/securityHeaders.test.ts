// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Guards the security headers in staticwebapp.config.json globalHeaders. The strict CSP is
// Report-Only for now (see the stack-hardening goal); the other headers are enforced.

const configPath = resolve(import.meta.dirname, '../../../staticwebapp.config.json');
const { globalHeaders } = JSON.parse(readFileSync(configPath, 'utf8')) as { globalHeaders: Record<string, string> };

/** True when the policy's script-src is strict: 'self' first, no unsafe-inline/eval, no https:/wildcard sources. */
const hasStrictScriptSrc = (policy: string): boolean => {
  const script =
    policy
      .split(';')
      .map((d) => d.trim())
      .find((d) => d.startsWith('script-src ')) ?? '';
  return (
    /^script-src 'self'/.test(script) &&
    !script.includes("'unsafe-inline'") &&
    !script.includes("'unsafe-eval'") &&
    !script.split(/\s+/).includes('https:') &&
    !script.includes('*')
  );
};

const csp = globalHeaders['Content-Security-Policy-Report-Only'] ?? '';
const directive = (name: string) =>
  csp
    .split(';')
    .map((d) => d.trim())
    .find((d) => d === name || d.startsWith(`${name} `)) ?? '';

describe('enforced security headers', () => {
  it('sets HSTS without preload', () => {
    expect(globalHeaders['Strict-Transport-Security']).toBe('max-age=31536000; includeSubDomains');
  });

  it('sets nosniff, referrer policy and frame denial', () => {
    expect(globalHeaders['X-Content-Type-Options']).toBe('nosniff');
    expect(globalHeaders['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(globalHeaders['X-Frame-Options']).toBe('DENY');
  });

  it('disables powerful browser features', () => {
    const pp = globalHeaders['Permissions-Policy'];
    for (const f of ['camera=()', 'microphone=()', 'geolocation=()', 'payment=()', 'usb=()']) {
      expect(pp).toContain(f);
    }
  });

  it('keeps the existing Vary and Cache-Control headers', () => {
    expect(globalHeaders.Vary).toBe('Accept,Accept-Encoding');
    expect(globalHeaders['Cache-Control']).toBe('public, max-age=3600');
  });
});

describe('Content-Security-Policy-Report-Only', () => {
  it('is not enforced under any casing', () => {
    expect(Object.keys(globalHeaders).filter((k) => k.toLowerCase() === 'content-security-policy')).toEqual([]);
    expect(csp).not.toBe('');
  });

  it('has a strict script-src', () => {
    const script = directive('script-src');
    expect(script).toMatch(/^script-src 'self'/);
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
    expect(script.split(/\s+/)).not.toContain('https:');
    expect(script).not.toContain('*');
  });

  it('locks down objects, base, forms, framing, workers and manifests', () => {
    expect(directive('default-src')).toBe("default-src 'self'");
    expect(directive('object-src')).toBe("object-src 'none'");
    expect(directive('base-uri')).toBe("base-uri 'self'");
    expect(directive('form-action')).toBe("form-action 'self'");
    expect(directive('frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(directive('worker-src')).toBe("worker-src 'self'");
    expect(directive('manifest-src')).toBe("manifest-src 'self'");
  });
});

describe('hasStrictScriptSrc helper bites', () => {
  it('accepts the shipped policy', () => expect(hasStrictScriptSrc(csp)).toBe(true));
  it.each([
    ['unsafe-inline', "default-src 'self'; script-src 'self' 'unsafe-inline'"],
    ['unsafe-eval', "script-src 'self' 'unsafe-eval'"],
    ['https: source', "script-src 'self' https:"],
    ['wildcard', "script-src 'self' *"],
    ['missing script-src', "default-src 'self'"],
    ["no 'self'", 'script-src https://a.example'],
  ])('rejects a policy with %s', (_l, policy) => expect(hasStrictScriptSrc(policy)).toBe(false));
});
