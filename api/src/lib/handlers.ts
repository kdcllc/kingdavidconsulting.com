// HTTP handlers with injected dependencies. SDK-free.
import { STATUS, isHoneypotFilled, validateContact, type ContactErrors } from '../shared/contract.js'
import { clientIp, json, parseBody, redirect, wantsJson, type Req, type Res } from './http.js'
import { hashIp } from './ip.js'
import { MailThrottledError, contactMessage, type Mailer } from './mailer.js'
import type { Limiter } from './ratelimit.js'

export interface ContactDeps {
  mailer: Mailer
  limiter: Limiter
  config: { mailFrom: string; contactTo: string; ipSalt: string }
  log?: (...a: unknown[]) => void
}

const ok = (req: Req): Res =>
  wantsJson(req.headers?.accept) ? json(200, { ok: true }) : redirect(STATUS.sent.path)

export function fail(req: Req, status: number, error: 'invalid' | 'rate_limited' | 'server', fields?: ContactErrors): Res {
  if (!wantsJson(req.headers?.accept)) return redirect(STATUS.error.path)
  const body: { ok: false; error: string; fields?: ContactErrors } = { ok: false, error }
  if (fields) body.fields = fields
  return json(status, body)
}

export async function handleContact(req: Req, deps: ContactDeps): Promise<Res> {
  // Oversized bodies (req.tooLarge) are rejected with 413 by the entry point (index.ts) before this runs.
  if (req.method !== 'POST') return json(405, { ok: false, error: 'invalid' })
  const input = parseBody({ contentType: req.headers?.['content-type'], text: req.text })
  if (isHoneypotFilled(input)) return ok(req)
  const ipKey = hashIp(clientIp(req.headers), deps.config.ipSalt)
  if (!(await deps.limiter.check(`c:${ipKey}`))) return fail(req, 429, 'rate_limited')
  const v = validateContact(input)
  if (!v.ok) return fail(req, 400, 'invalid', v.errors)
  try {
    await deps.mailer.send(contactMessage({ from: deps.config.mailFrom, to: deps.config.contactTo, input: v.value }))
  } catch (err) {
    if (err instanceof MailThrottledError) return fail(req, 429, 'rate_limited')
    // Log the failure kind only: never the message, name or address.
    const e = err as { statusCode?: number; code?: string; name?: string }
    deps.log?.('contact: send failed', e?.statusCode ?? e?.code ?? e?.name)
    return fail(req, 500, 'server')
  }
  return ok(req)
}
