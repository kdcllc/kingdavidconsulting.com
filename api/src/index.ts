// Azure Functions v4 entry: wires real clients to the SDK-free handlers.
import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions'
import { EmailClient } from '@azure/communication-email'
import { TableClient } from '@azure/data-tables'
import { STATUS } from './shared/contract.js'
import { fail, handleChallenge, handleContact, type ContactDeps } from './lib/handlers.js'
import { json, parseBody, redirect, toReq, toResponse, wantsJson } from './lib/http.js'
import { createNonceStore, NONCE_TABLE, type NonceTableLike } from './lib/nonces.js'
import { createMailer, type EmailClientLike } from './lib/mailer.js'
import { createRateLimiter, type TableLike } from './lib/ratelimit.js'
import { OUTREACH_FUNCTION_ROUTES } from './shared/outreach.js'
import { OUTREACH_HANDLERS, type EmailSender, type OutreachHandler } from './lib/outreach/handlers.js'
import { readEmailConfig } from './lib/outreach/email.js'
import { handleUnsubscribe } from './lib/outreach/unsubscribe.js'
import { error as outreachError } from './lib/outreach/respond.js'
import {
  ACTIVITIES_TABLE,
  createOutreachStore,
  LEADS_TABLE,
  type OutreachStore,
  type OutreachTableLike,
} from './lib/outreach/store.js'

const REQUIRED = ['ACS_CONNECTION_STRING', 'STORAGE_CONNECTION_STRING', 'MAIL_FROM', 'CONTACT_TO', 'IP_HASH_SALT', 'CHALLENGE_SECRET'] as const

type Log = (...a: unknown[]) => void
type Base = { config: ContactDeps['config']; client: EmailClientLike; table: TableLike; nonceTable: NonceTableLike }

let cached: Base | undefined
async function getBase(log: Log): Promise<Base | null> {
  const env = process.env
  const missing = REQUIRED.filter((n) => !env[n])
  if (missing.length) {
    log(`missing app setting(s): ${missing.join(', ')}`)
    return null
  }
  if (!cached) {
    const t = TableClient.fromConnectionString(env.STORAGE_CONNECTION_STRING!, 'ratelimits')
    try {
      await t.createTable() // no-op when it already exists
    } catch (err) {
      const e = err as { statusCode?: number; code?: string; name?: string }
      log('createTable ratelimits failed', e?.statusCode ?? e?.code ?? e?.name) // best effort
    }
    const nt = TableClient.fromConnectionString(env.STORAGE_CONNECTION_STRING!, NONCE_TABLE)
    try {
      await nt.createTable() // no-op when it already exists
    } catch (err) {
      const e = err as { statusCode?: number; code?: string; name?: string }
      log(`createTable ${NONCE_TABLE} failed`, e?.statusCode ?? e?.code ?? e?.name) // best effort
    }
    cached = {
      config: {
        mailFrom: env.MAIL_FROM!,
        contactTo: env.CONTACT_TO!,
        ipSalt: env.IP_HASH_SALT!,
        challengeSecret: env.CHALLENGE_SECRET!,
      },
      client: new EmailClient(env.ACS_CONNECTION_STRING!, { retryOptions: { maxRetries: 0 } }) as unknown as EmailClientLike,
      table: t as unknown as TableLike,
      nonceTable: nt as unknown as NonceTableLike,
    }
  }
  return cached
}

async function contactHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const log: Log = (...a) => context.log(...a)
  const req = await toReq(request)
  if (req.tooLarge) return toResponse(fail(req, 413, 'invalid')) as HttpResponseInit
  try {
    const base = await getBase(log)
    if (!base) return toResponse(fail(req, 500, 'server')) as HttpResponseInit
    const deps: ContactDeps = {
      mailer: createMailer({ client: base.client, log }),
      limiter: createRateLimiter({ table: base.table, now: () => Date.now(), log }),
      nonces: createNonceStore({ table: base.nonceTable, now: () => Date.now(), log }),
      now: () => Date.now(),
      config: base.config,
      log,
    }
    return toResponse(await handleContact(req, deps)) as HttpResponseInit
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string }
    log('handler failed', e?.statusCode ?? e?.code ?? e?.name)
    return toResponse(
      wantsJson(req.headers.accept) ? json(500, { ok: false, error: 'server' }) : redirect(STATUS.error.path),
    ) as HttpResponseInit
  }
}

export async function challengeHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const log: Log = (...a) => context.log(...a)
  try {
    const secret = process.env.CHALLENGE_SECRET
    if (!secret) {
      log('missing app setting(s): CHALLENGE_SECRET')
      return toResponse(json(500, { ok: false, error: 'server' })) as HttpResponseInit
    }
    const req = await toReq(request)
    return toResponse(handleChallenge(req, { secret, now: () => Date.now() })) as HttpResponseInit
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string }
    log('challenge failed', e?.statusCode ?? e?.code ?? e?.name)
    return toResponse(json(500, { ok: false, error: 'server' })) as HttpResponseInit
  }
}

app.http('contact', { methods: ['POST'], authLevel: 'anonymous', route: 'contact', handler: contactHandler })
app.http('challenge', { methods: ['GET'], authLevel: 'anonymous', route: 'challenge', handler: challengeHandler })

// --- Outreach admin API (/api/outreach/*) ---------------------------------------
// Uses STORAGE_CONNECTION_STRING only (never getBase), so missing mail/ACS settings never break the admin.
// Auth: SWA routes require the `admin` role and every handler re-checks x-ms-client-principal.

let outreachStore: OutreachStore | undefined
async function getOutreachStore(log: Log): Promise<OutreachStore | null> {
  const cs = process.env.STORAGE_CONNECTION_STRING
  if (!cs) {
    log('missing app setting(s): STORAGE_CONNECTION_STRING')
    return null
  }
  if (!outreachStore) {
    const tables: Record<string, OutreachTableLike> = {}
    for (const name of [LEADS_TABLE, ACTIVITIES_TABLE]) {
      const t = TableClient.fromConnectionString(cs, name)
      try {
        await t.createTable() // no-op when it already exists
      } catch (err) {
        const e = err as { statusCode?: number; code?: string; name?: string }
        log(`createTable ${name} failed`, e?.statusCode ?? e?.code ?? e?.name) // best effort
      }
      tables[name] = t as unknown as OutreachTableLike
    }
    outreachStore = createOutreachStore({ leads: tables[LEADS_TABLE], activities: tables[ACTIVITIES_TABLE] })
  }
  return outreachStore
}

// Proposal email: OUTREACH_* settings + UNSUBSCRIBE_SECRET + ACS_CONNECTION_STRING. Missing → null (503).
let outreachEmailClient: EmailClientLike | undefined
async function getOutreachEmail(log: Log): Promise<EmailSender | null> {
  const config = readEmailConfig(process.env)
  const cs = process.env.ACS_CONNECTION_STRING
  if (!config || !cs) return null
  if (!outreachEmailClient) {
    outreachEmailClient = new EmailClient(cs, { retryOptions: { maxRetries: 0 } }) as unknown as EmailClientLike
  }
  return { config, mailer: createMailer({ client: outreachEmailClient, log }) }
}

function outreachFunction(handler: OutreachHandler) {
  return async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    const log: Log = (...a) => context.log(...a)
    try {
      const req = { ...(await toReq(request)), method: request.method }
      const res = await handler(
        req,
        { id: request.params?.id },
        { getStore: () => getOutreachStore(log), now: () => Date.now(), log, getEmail: () => getOutreachEmail(log) },
      )
      return toResponse(res) as HttpResponseInit
    } catch (err) {
      const e = err as { statusCode?: number; code?: string; name?: string }
      log('outreach failed', e?.statusCode ?? e?.code ?? e?.name)
      return toResponse(outreachError(500, 'Server error')) as HttpResponseInit
    }
  }
}

function registerOutreach(key: keyof typeof OUTREACH_FUNCTION_ROUTES): void {
  const { methods, handler } = OUTREACH_HANDLERS[key]
  app.http(`outreach-${key}`, {
    methods: [...methods],
    authLevel: 'anonymous',
    route: OUTREACH_FUNCTION_ROUTES[key],
    handler: outreachFunction(handler),
  })
}

registerOutreach('leads') // GET, POST    outreach/leads
registerOutreach('lead') // PUT, DELETE    outreach/leads/{id}
registerOutreach('activities') // GET, POST outreach/leads/{id}/activities
registerOutreach('import') // POST         outreach/import
registerOutreach('emailPreview') // POST  outreach/leads/{id}/email/preview
registerOutreach('email') // POST         outreach/leads/{id}/email

// --- Unsubscribe (/api/unsubscribe, anonymous) ---------------------------------
// GET shows a confirm page; POST (form or RFC 8058 one-click) marks the lead do_not_contact.
export async function unsubscribeHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const log: Log = (...a) => context.log(...a)
  try {
    const req = await toReq(request)
    const form = req.tooLarge ? {} : parseBody({ contentType: req.headers['content-type'], text: req.text })
    const fromQuery = request.query?.get('t') ?? ''
    const token = fromQuery || (typeof form.t === 'string' ? form.t : '')
    return await handleUnsubscribe(
      { method: request.method, token },
      { secret: process.env.UNSUBSCRIBE_SECRET, getStore: () => getOutreachStore(log), now: () => Date.now(), log },
    )
  } catch (err) {
    const e = err as { statusCode?: number; code?: string; name?: string }
    log('unsubscribe failed', e?.statusCode ?? e?.code ?? e?.name)
    return { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, body: 'Server error' }
  }
}

app.http('unsubscribe', { methods: ['GET', 'POST'], authLevel: 'anonymous', route: 'unsubscribe', handler: unsubscribeHandler })
