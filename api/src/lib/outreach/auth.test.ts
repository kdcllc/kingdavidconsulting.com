import { describe, expect, it } from 'vitest';
import { readPrincipal, requireAdmin } from './auth.js';

const b64 = (v: unknown): string => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v), 'utf8').toString('base64');
const principal = (userRoles: unknown) => b64({ identityProvider: 'aad', userId: 'u1', userDetails: 'owner@example.test', userRoles });
const req = (headers: Record<string, string>) => ({ method: 'GET', headers });

describe('readPrincipal', () => {
  it('decodes a base64 JSON client principal', () => {
    expect(readPrincipal({ 'x-ms-client-principal': principal(['anonymous', 'authenticated', 'admin']) })).toEqual({
      identityProvider: 'aad',
      userId: 'u1',
      userDetails: 'owner@example.test',
      userRoles: ['anonymous', 'authenticated', 'admin'],
    });
  });
  it('matches the header name in any case and drops non-string roles', () => {
    const p = readPrincipal({ 'X-MS-Client-Principal': principal(['admin', 7, null]) });
    expect(p?.userRoles).toEqual(['admin']);
  });
  it('returns null for a missing, blank, non-JSON, non-object or role-less header', () => {
    expect(readPrincipal(undefined)).toBeNull();
    expect(readPrincipal({})).toBeNull();
    expect(readPrincipal({ 'x-ms-client-principal': '  ' })).toBeNull();
    expect(readPrincipal({ 'x-ms-client-principal': '%%%not-base64%%%' })).toBeNull();
    expect(readPrincipal({ 'x-ms-client-principal': b64('not json') })).toBeNull();
    expect(readPrincipal({ 'x-ms-client-principal': b64([1, 2]) })).toBeNull();
    expect(readPrincipal({ 'x-ms-client-principal': b64({ userDetails: 'x' }) })).toBeNull();
  });
});

describe('requireAdmin', () => {
  it('401 without a principal header', () => {
    expect(requireAdmin(req({}))).toMatchObject({
      status: 401,
      headers: { 'Cache-Control': 'no-store' },
      jsonBody: { error: 'Unauthorized' },
    });
  });
  it('401 for an undecodable principal header', () => {
    expect(requireAdmin(req({ 'x-ms-client-principal': 'garbage!' }))?.status).toBe(401);
  });
  it('403 for a signed-in user without the admin role', () => {
    const r = requireAdmin(req({ 'x-ms-client-principal': principal(['anonymous', 'authenticated']) }));
    expect(r).toMatchObject({ status: 403, headers: { 'Cache-Control': 'no-store' }, jsonBody: { error: 'Forbidden' } });
  });
  it('403 when a role merely contains "admin"', () => {
    expect(requireAdmin(req({ 'x-ms-client-principal': principal(['administrator', 'not-admin']) }))?.status).toBe(403);
  });
  it('null (allowed) for a principal with the admin role', () => {
    expect(requireAdmin(req({ 'x-ms-client-principal': principal(['authenticated', 'admin']) }))).toBeNull();
  });
});

describe('readPrincipal payload shape (pinned)', () => {
  it('returns null for an array payload or a non-array userRoles', () => {
    expect(readPrincipal({ 'x-ms-client-principal': b64([1]) })).toBeNull();
    expect(readPrincipal({ 'x-ms-client-principal': b64({ userRoles: 'admin' }) })).toBeNull();
    expect(readPrincipal({ 'x-ms-client-principal': b64('null') })).toBeNull();
  });
  it('blanks non-string identity fields', () => {
    expect(readPrincipal({ 'x-ms-client-principal': b64({ userId: 7, userRoles: ['admin'] }) })).toEqual({
      identityProvider: '',
      userId: '',
      userDetails: '',
      userRoles: ['admin'],
    });
  });
});
