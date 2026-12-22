import { describe, expect, it } from 'vitest';
import { safeParse } from 'valibot';
import {
  challengeTokenPayloadSchema,
  clientPrincipalSchema,
  contactFormBodySchema,
  oauthFormBodySchema,
  oauthRegisterBodySchema,
  outreachImportBodySchema,
  outreachRequestBodySchema,
  rpcBodySchema,
  rpcMessageSchema,
  storedAuthRecordSchema,
} from './schemas.js';

const ok = (schema: Parameters<typeof safeParse>[0], x: unknown) => safeParse(schema, x).success;

describe('challengeTokenPayloadSchema', () => {
  const good = { v: 1, n: 'nonce', iat: 1_700_000_000_000, h: 'hash' };
  it('accepts a valid payload', () => expect(ok(challengeTokenPayloadSchema, good)).toBe(true));
  it.each([
    ['wrong version', { ...good, v: 2 }],
    ['non-string nonce', { ...good, n: 1 }],
    ['non-finite issue time', { ...good, iat: Infinity }],
    ['string hash', { ...good, h: 5 }],
    ['an array', []],
    ['null', null],
  ])('rejects %s', (_l, x) => expect(ok(challengeTokenPayloadSchema, x)).toBe(false));
});

describe('outreachRequestBodySchema', () => {
  it('accepts any JSON value, leaving field errors to the validators', () => {
    for (const x of [{ a: 1 }, [], null, 'x', 7]) expect(ok(outreachRequestBodySchema, x)).toBe(true);
  });
  it('keeps the parsed value unchanged', () => {
    const x = { company: 'Acme' };
    expect(safeParse(outreachRequestBodySchema, x).output).toBe(x);
  });
});

describe('clientPrincipalSchema', () => {
  it('accepts a principal with a userRoles array', () => {
    expect(ok(clientPrincipalSchema, { userId: 'u', userRoles: ['admin', 3] })).toBe(true);
  });
  it.each([
    ['no userRoles', { userId: 'u' }],
    ['string userRoles', { userRoles: 'admin' }],
    ['an array', [1]],
    ['null', null],
  ])('rejects %s', (_l, x) => expect(ok(clientPrincipalSchema, x)).toBe(false));
});

describe('contactFormBodySchema', () => {
  it('accepts an object', () => expect(safeParse(contactFormBodySchema, { name: 'A' }).output).toEqual({ name: 'A' }));
  it.each([
    ['an array', []],
    ['null', null],
    ['a string', 'x'],
    ['a number', 7],
  ])('rejects %s', (_l, x) => expect(ok(contactFormBodySchema, x)).toBe(false));
});

describe('storedAuthRecordSchema', () => {
  it('accepts a record with a numeric expiresAt', () => expect(ok(storedAuthRecordSchema, { userId: 'u', expiresAt: 5 })).toBe(true));
  it.each([
    ['missing expiresAt', { userId: 'u' }],
    ['string expiresAt', { expiresAt: '5' }],
    ['an array', [5]],
    ['null', null],
  ])('rejects %s', (_l, x) => expect(ok(storedAuthRecordSchema, x)).toBe(false));
});

describe('oauthRegisterBodySchema', () => {
  it('accepts an object, even an empty one', () => {
    expect(ok(oauthRegisterBodySchema, { redirect_uris: ['https://claude.ai/cb'], client_name: 'C' })).toBe(true);
    expect(ok(oauthRegisterBodySchema, {})).toBe(true);
  });
  it.each([
    ['an array', []],
    ['null', null],
    ['a number', 7],
  ])('rejects %s', (_l, x) => expect(ok(oauthRegisterBodySchema, x)).toBe(false));
});

describe('oauthFormBodySchema', () => {
  it('keeps only string values', () => {
    expect(safeParse(oauthFormBodySchema, { a: 'x', b: 2, c: null, d: ['y'] }).output).toEqual({ a: 'x' });
  });
  it.each([
    ['an array', ['a']],
    ['null', null],
    ['a string', 'x'],
  ])('rejects %s', (_l, x) => expect(ok(oauthFormBodySchema, x)).toBe(false));
});

describe('rpcBodySchema', () => {
  it('accepts a message, a batch and any other JSON value', () => {
    expect(safeParse(rpcBodySchema, [{ jsonrpc: '2.0' }]).output).toEqual([{ jsonrpc: '2.0' }]);
    for (const x of [{ jsonrpc: '2.0', id: 1, method: 'ping' }, 7, null, 'x', []]) expect(ok(rpcBodySchema, x)).toBe(true);
  });
});

describe('rpcMessageSchema', () => {
  it('accepts a 2.0 message with or without id, method and params', () => {
    expect(ok(rpcMessageSchema, { jsonrpc: '2.0', id: 1, method: 'ping' })).toBe(true);
    expect(ok(rpcMessageSchema, { jsonrpc: '2.0' })).toBe(true);
  });
  it.each([
    ['jsonrpc 1.0', { jsonrpc: '1.0', id: 1, method: 'ping' }],
    ['no jsonrpc', { id: 1 }],
    ['an array', []],
    ['null', null],
    ['a number', 7],
  ])('rejects %s', (_l, x) => expect(ok(rpcMessageSchema, x)).toBe(false));
});

describe('outreachImportBodySchema', () => {
  it('accepts an object with a leads array', () => expect(ok(outreachImportBodySchema, { leads: [{}, 1] })).toBe(true));
  it.each([
    ['no leads', {}],
    ['string leads', { leads: 'x' }],
    ['an array', []],
    ['null', null],
  ])('rejects %s', (_l, x) => expect(ok(outreachImportBodySchema, x)).toBe(false));
});

describe('boundary cases', () => {
  const big = 'x'.repeat(100_000);
  it('challenge payload rejects a missing required field and NaN', () => {
    expect(ok(challengeTokenPayloadSchema, { v: 1, n: 'n', iat: 1 })).toBe(false);
    expect(ok(challengeTokenPayloadSchema, { v: 1, n: 'n', iat: NaN, h: 'h' })).toBe(false);
  });
  it('challenge payload strips unknown fields', () => {
    const r = safeParse(challengeTokenPayloadSchema, { v: 1, n: 'n', iat: 1, h: 'h', extra: 1 });
    expect(r.success).toBe(true);
    expect(r.output).toEqual({ v: 1, n: 'n', iat: 1, h: 'h' });
  });
  it('schemas define no length caps: an oversize string is still accepted', () => {
    expect(ok(challengeTokenPayloadSchema, { v: 1, n: big, iat: 1, h: big })).toBe(true);
  });
  it('import body rejects a missing leads field and a non-array leads', () => {
    expect(ok(outreachImportBodySchema, {})).toBe(false);
    expect(ok(outreachImportBodySchema, { leads: 'x' })).toBe(false);
    expect(ok(outreachImportBodySchema, { leads: [] })).toBe(true);
  });
  it('stored auth record rejects a missing or null expiresAt', () => {
    expect(ok(storedAuthRecordSchema, {})).toBe(false);
    expect(ok(storedAuthRecordSchema, { expiresAt: null })).toBe(false);
  });
  it('rpc message rejects a wrong jsonrpc version and an array', () => {
    expect(ok(rpcMessageSchema, { jsonrpc: '1.0' })).toBe(false);
    expect(ok(rpcMessageSchema, [{ jsonrpc: '2.0' }])).toBe(false);
  });
  it('oauth form body drops non-string values from the output', () => {
    expect(safeParse(oauthFormBodySchema, { a: 'x', b: 1, c: null }).output).toEqual({ a: 'x' });
  });
  it('client principal rejects a non-array userRoles', () => {
    expect(ok(clientPrincipalSchema, { userRoles: 'admin' })).toBe(false);
    expect(ok(clientPrincipalSchema, {})).toBe(false);
  });
});
