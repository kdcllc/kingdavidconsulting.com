import { describe, expect, it, vi } from 'vitest'
import { STATUS } from '../shared/contract.js'
import { handleContact, type ContactDeps } from './handlers.js'
import { MailThrottledError } from './mailer.js'
import type { Req } from './http.js'

const NAME = 'Zed Visitor'
const EMAIL = 'zed.visitor@example.org'
const COMPANY = 'Zedcorp'
const MESSAGE = 'Hello there, I would like a consultation please.'
const IP = '203.0.113.77'
const valid = { name: NAME, email: EMAIL, company: COMPANY, topic: 'copilot', message: MESSAGE }

function setup(over: Partial<{ allow: boolean; send: () => Promise<void> }> = {}) {
  const log = vi.fn()
  const limiter = { check: vi.fn(async () => over.allow ?? true) }
  const mailer = { send: vi.fn(over.send ?? (async () => undefined)) }
  const deps: ContactDeps = { mailer, limiter, config: { mailFrom: 'f@x.com', contactTo: 't@x.com', ipSalt: 'salt' }, log }
  return { deps, log, limiter, mailer }
}
const jsonReq = (body: unknown, method = 'POST'): Req => ({
  method,
  headers: { accept: 'application/json', 'content-type': 'application/json', 'x-azure-clientip': IP },
  text: JSON.stringify(body),
})
const formReq = (body: Record<string, string>): Req => ({
  method: 'POST',
  headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded', 'x-azure-clientip': IP },
  text: new URLSearchParams(body).toString(),
})

describe('handleContact', () => {
  it('405 for non-POST', async () => {
    const s = setup()
    const r = await handleContact(jsonReq(valid, 'GET'), s.deps)
    expect(r).toMatchObject({ status: 405, jsonBody: { ok: false, error: 'invalid' } })
    expect(s.mailer.send).not.toHaveBeenCalled()
  })
  it('honeypot: silent success, no limiter, no send', async () => {
    const s = setup()
    const j = await handleContact(jsonReq({ ...valid, kdc_hp: 'bot' }), s.deps)
    expect(j).toMatchObject({ status: 200, jsonBody: { ok: true } })
    const f = await handleContact(formReq({ ...valid, kdc_hp: 'bot' }), s.deps)
    expect(f).toMatchObject({ status: 303, headers: { Location: STATUS.sent.path } })
    expect(s.limiter.check).not.toHaveBeenCalled()
    expect(s.mailer.send).not.toHaveBeenCalled()
  })
  it('rate limited uses hashed key and returns 429 / redirect', async () => {
    const s = setup({ allow: false })
    const r = await handleContact(jsonReq(valid), s.deps)
    expect(r).toMatchObject({ status: 429, jsonBody: { ok: false, error: 'rate_limited' } })
    const key = (s.limiter.check.mock.calls[0] as unknown as [string])[0]
    expect(key).toMatch(/^c:[0-9a-f]{64}$/)
    expect(key).not.toContain(IP)
    expect(s.mailer.send).not.toHaveBeenCalled()
    expect(await handleContact(formReq(valid), s.deps)).toMatchObject({ status: 303, headers: { Location: STATUS.error.path } })
  })
  it('400 invalid with fields; redirect for forms', async () => {
    const s = setup()
    const r = await handleContact(jsonReq({ ...valid, email: 'nope', message: 'x' }), s.deps)
    expect(r.status).toBe(400)
    expect(r.jsonBody).toMatchObject({ ok: false, error: 'invalid', fields: { email: 'invalid', message: 'too_short' } })
    expect(s.mailer.send).not.toHaveBeenCalled()
    expect(await handleContact(formReq({ name: '' }), s.deps)).toMatchObject({ status: 303, headers: { Location: STATUS.error.path } })
  })
  it('malformed body is a validation failure', async () => {
    const s = setup()
    const r = await handleContact({ method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' }, text: '{bad' }, s.deps)
    expect(r.status).toBe(400)
  })
  it('throttled send -> 429', async () => {
    const s = setup({ send: async () => { throw new MailThrottledError() } })
    expect(await handleContact(jsonReq(valid), s.deps)).toMatchObject({ status: 429, jsonBody: { error: 'rate_limited' } })
    expect(s.mailer.send).toHaveBeenCalledTimes(1)
  })
  it('failed send -> 500 and logs only the code', async () => {
    const s = setup({ send: async () => { throw Object.assign(new Error(`${EMAIL} ${MESSAGE}`), { statusCode: 503 }) } })
    expect(await handleContact(jsonReq(valid), s.deps)).toMatchObject({ status: 500, jsonBody: { ok: false, error: 'server' } })
    expect(s.log).toHaveBeenCalledWith('contact: send failed', 503)
    expect(await handleContact(formReq(valid), s.deps)).toMatchObject({ status: 303, headers: { Location: STATUS.error.path } })
  })
  it('success JSON: one send with reply-to', async () => {
    const s = setup()
    expect(await handleContact(jsonReq(valid), s.deps)).toMatchObject({ status: 200, jsonBody: { ok: true } })
    expect(s.mailer.send).toHaveBeenCalledTimes(1)
    const m = (s.mailer.send.mock.calls[0] as unknown as [any])[0]
    expect(m.replyTo[0].address).toBe(EMAIL)
    expect(m.recipients.to[0].address).toBe('t@x.com')
    expect(m.senderAddress).toBe('f@x.com')
  })
  it('success form: 303 to thank-you', async () => {
    const s = setup()
    expect(await handleContact(formReq(valid), s.deps)).toMatchObject({ status: 303, headers: { Location: STATUS.sent.path } })
    expect(s.mailer.send).toHaveBeenCalledTimes(1)
  })
  it('tooLarge: 413 JSON or redirect, nothing called', async () => {
    const s = setup()
    expect(await handleContact({ tooLarge: true, headers: { accept: 'application/json' } }, s.deps)).toMatchObject({ status: 413, jsonBody: { ok: false, error: 'invalid' } })
    expect(await handleContact({ tooLarge: true, headers: { accept: 'text/html' } }, s.deps)).toMatchObject({ status: 303, headers: { Location: STATUS.error.path } })
    expect(s.limiter.check).not.toHaveBeenCalled()
  })
  it('never logs name, email, message, company or ip', async () => {
    const s = setup({ send: async () => { throw Object.assign(new Error(`${NAME} ${EMAIL}`), { code: 'Boom' }) } })
    await handleContact(jsonReq(valid), s.deps)
    await handleContact(jsonReq({ ...valid, email: 'bad' }), s.deps)
    const logged = JSON.stringify(s.log.mock.calls)
    for (const secret of [NAME, EMAIL, MESSAGE, COMPANY, IP]) expect(logged).not.toContain(secret)
  })
})
