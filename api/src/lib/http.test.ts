import { describe, expect, it, vi } from 'vitest';
import { MAX_BODY_BYTES, clientIp, json, parseBody, redirect, toReq, toResponse, wantsJson } from './http.js';

const mk = (text: string, headers: [string, string][] = [['Accept', 'application/json']]) => ({
  method: 'POST',
  headers,
  text: () => Promise.resolve(text),
});

describe('toReq', () => {
  it('lower-cases headers and keeps text', async () => {
    const r = await toReq(
      mk('hi', [
        ['Content-Type', 'x'],
        ['X-Foo', 'Bar'],
      ]),
    );
    expect(r).toEqual({ method: 'POST', headers: { 'content-type': 'x', 'x-foo': 'Bar' }, text: 'hi' });
  });
  it('flags bodies over 32 KiB', async () => {
    expect(MAX_BODY_BYTES).toBe(32768);
    expect((await toReq(mk('a'.repeat(32769)))).tooLarge).toBe(true);
    expect((await toReq(mk('a'.repeat(32768)))).tooLarge).toBeUndefined();
  });
  it('rejects a declared Content-Length over 32 KiB without reading the body', async () => {
    const text = vi.fn(() => Promise.resolve('small'));
    const r = await toReq({ method: 'POST', headers: [['Content-Length', '32769']], text });
    expect(r.tooLarge).toBe(true);
    expect(text).not.toHaveBeenCalled();
  });
  it('reads a streamed body up to the cap and keeps it', async () => {
    const body = new Blob(['h\u00e9', 'llo']).stream();
    const text = vi.fn(() => Promise.resolve('unused'));
    const r = await toReq({ method: 'POST', headers: [['content-length', '6']], body, text });
    expect(r).toEqual({ method: 'POST', headers: { 'content-length': '6' }, text: 'h\u00e9llo' });
    expect(text).not.toHaveBeenCalled();
  });
  it('accepts a streamed body of exactly 32 KiB', async () => {
    const r = await toReq({ method: 'POST', headers: [], body: new Blob(['a'.repeat(32768)]).stream(), text: () => Promise.resolve('') });
    expect(r.tooLarge).toBeUndefined();
    expect(r.text).toHaveLength(32768);
  });
  it('stops reading a streamed body once it exceeds 32 KiB (no or lying Content-Length)', async () => {
    let pulls = 0;
    let cancelled = false;
    const chunk = new Uint8Array(16 * 1024);
    const body = new ReadableStream<Uint8Array>(
      {
        pull(c) {
          pulls++;
          c.enqueue(chunk); // endless: never closes on its own
        },
        cancel() {
          cancelled = true;
        },
      },
      { highWaterMark: 0 },
    );
    const r = await toReq({ method: 'POST', headers: [['content-length', '10']], body, text: () => Promise.resolve('') });
    expect(r).toEqual({ tooLarge: true, headers: { 'content-length': '10' } });
    expect(cancelled).toBe(true);
    expect(pulls).toBeLessThanOrEqual(4);
  });
});

describe('parseBody', () => {
  it('parses JSON', () => expect(parseBody({ contentType: 'application/json', text: '{"a":1}' })).toEqual({ a: 1 }));
  it('parses urlencoded', () =>
    expect(parseBody({ contentType: 'application/x-www-form-urlencoded', text: 'a=1&b=x%20y' })).toEqual({ a: '1', b: 'x y' }));
  it('returns {} when malformed, non-object or unknown type', () => {
    expect(parseBody({ contentType: 'application/json', text: '{bad' })).toEqual({});
    expect(parseBody({ contentType: 'application/json', text: '[1]' })).toEqual({});
    expect(parseBody({ contentType: 'text/plain', text: 'a=1' })).toEqual({});
    expect(parseBody({})).toEqual({});
  });
});

describe('responses', () => {
  it('json, redirect, toResponse, wantsJson', () => {
    expect(json(200, { ok: true })).toEqual({ status: 200, headers: { 'Content-Type': 'application/json' }, jsonBody: { ok: true } });
    expect(redirect('/x')).toEqual({ status: 303, headers: { Location: '/x' } });
    expect(toResponse({ status: 303, headers: { Location: '/x' } })).toEqual({ status: 303, headers: { Location: '/x' } });
    expect(toResponse({ status: 200, jsonBody: { a: 1 } })).toEqual({ status: 200, jsonBody: { a: 1 } });
    expect(wantsJson('Application/JSON, */*')).toBe(true);
    expect(wantsJson('text/html')).toBe(false);
    expect(wantsJson(undefined)).toBe(false);
  });
});

describe('clientIp', () => {
  it('prefers x-azure-clientip', () => expect(clientIp({ 'x-azure-clientip': '1.2.3.4', 'x-forwarded-for': '9.9.9.9' })).toBe('1.2.3.4'));
  it('strips ports', () => {
    expect(clientIp({ 'x-azure-clientip': '1.2.3.4:5555' })).toBe('1.2.3.4');
    expect(clientIp({ 'x-forwarded-for': '5.6.7.8:80, 1.1.1.1' })).toBe('5.6.7.8');
    expect(clientIp({ 'x-forwarded-for': '[2001:db8::1]:443' })).toBe('2001:db8::1');
  });
  it('falls back to xff first entry, then unknown', () => {
    expect(clientIp({ 'x-forwarded-for': '7.7.7.7, 8.8.8.8' })).toBe('7.7.7.7');
    expect(clientIp({})).toBe('unknown');
    expect(clientIp(undefined)).toBe('unknown');
  });
});

describe('parseBody malformed JSON shapes (pinned)', () => {
  it.each(['null', '"text"', '7', 'true', ''])('returns {} for JSON body %j', (text) => {
    expect(parseBody({ contentType: 'application/json', text })).toEqual({});
  });
});
