// Azure Functions v4 entry: wires real clients to the SDK-free handlers.
import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions'
import { EmailClient } from '@azure/communication-email'
import { TableClient } from '@azure/data-tables'
import { STATUS } from './shared/contract.js'
import { fail, handleContact, type ContactDeps } from './lib/handlers.js'
import { json, redirect, toReq, toResponse, wantsJson } from './lib/http.js'
import { createMailer, type EmailClientLike } from './lib/mailer.js'
import { createRateLimiter, type TableLike } from './lib/ratelimit.js'

const REQUIRED = ['ACS_CONNECTION_STRING', 'STORAGE_CONNECTION_STRING', 'MAIL_FROM', 'CONTACT_TO', 'IP_HASH_SALT'] as const

type Log = (...a: unknown[]) => void
type Base = { config: ContactDeps['config']; client: EmailClientLike; table: TableLike }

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
    cached = {
      config: { mailFrom: env.MAIL_FROM!, contactTo: env.CONTACT_TO!, ipSalt: env.IP_HASH_SALT! },
      client: new EmailClient(env.ACS_CONNECTION_STRING!, { retryOptions: { maxRetries: 0 } }) as unknown as EmailClientLike,
      table: t as unknown as TableLike,
    }
  }
  return cached
}

export async function contactHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const log: Log = (...a) => context.log(...a)
  const req = await toReq(request)
  if (req.tooLarge) return toResponse(fail(req, 413, 'invalid')) as HttpResponseInit
  try {
    const base = await getBase(log)
    if (!base) return toResponse(fail(req, 500, 'server')) as HttpResponseInit
    const deps: ContactDeps = {
      mailer: createMailer({ client: base.client, log }),
      limiter: createRateLimiter({ table: base.table, now: () => Date.now(), log }),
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

app.http('contact', { methods: ['POST'], authLevel: 'anonymous', route: 'contact', handler: contactHandler })
