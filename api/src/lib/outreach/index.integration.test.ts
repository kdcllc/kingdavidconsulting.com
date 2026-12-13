// Wiring test for the outreach registrations in api/src/index.ts: real handlers + mocked Azure SDKs.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OUTREACH_FUNCTION_ROUTES } from '../../shared/outreach.js'

type Res = { status: number; headers?: Record<string, string>; jsonBody?: unknown }
type Handler = (req: unknown, ctx: unknown) => Promise<Res>
type Registration = { methods: string[]; authLevel: string; route: string; handler: Handler }

const ADMIN = Buffer.from(JSON.stringify({ identityProvider: 'aad', userDetails: 'owner', userRoles: ['admin'] })).toString('base64')

let registrations: Map<string, Registration>
let tablesCreated: string[]
let log: ReturnType<typeof vi.fn>

async function load(): Promise<void> {
  vi.resetModules()
  registrations = new Map()
  tablesCreated = []
  const rows = new Map<string, Record<string, unknown>>()
  vi.doMock('@azure/functions', () => ({
    app: { http: (name: string, opts: Registration) => void registrations.set(name, opts) },
  }))
  vi.doMock('@azure/communication-email', () => ({ EmailClient: class {} }))
  vi.doMock('@azure/data-tables', () => ({
    TableClient: {
      fromConnectionString: (_cs: string, table: string) => ({
        async createTable() {
          tablesCreated.push(table)
        },
        async getEntity(pk: string, rk: string) {
          const e = rows.get(`${table}|${pk}|${rk}`)
          if (!e) throw Object.assign(new Error('nf'), { statusCode: 404 })
          return { ...e }
        },
        async upsertEntity(e: Record<string, unknown>) {
          rows.set(`${table}|${e.partitionKey}|${e.rowKey}`, { ...e })
        },
        async deleteEntity(pk: string, rk: string) {
          rows.delete(`${table}|${pk}|${rk}`)
        },
        async *listEntities({ queryOptions: { filter } }: { queryOptions: { filter: string } }) {
          const pk = /PartitionKey eq '([^']*)'/.exec(filter)![1]
          for (const [k, e] of rows) if (k.startsWith(`${table}|${pk}|`)) yield { ...e }
        },
      }),
    },
  }))
  await import('../../index.js')
}

const request = (method: string, opts: { body?: unknown; params?: Record<string, string>; principal?: string } = {}) => ({
  method,
  params: opts.params ?? {},
  headers: new Headers({
    'content-type': 'application/json',
    ...(opts.principal === '' ? {} : { 'x-ms-client-principal': opts.principal ?? ADMIN }),
  }),
  text: async () => (opts.body === undefined ? '' : JSON.stringify(opts.body)),
})

const call = (name: string, req: unknown) => registrations.get(name)!.handler(req, { log })

beforeEach(async () => {
  log = vi.fn()
  for (const k of ['ACS_CONNECTION_STRING', 'MAIL_FROM', 'CONTACT_TO', 'IP_HASH_SALT', 'CHALLENGE_SECRET']) delete process.env[k]
  process.env.STORAGE_CONNECTION_STRING = 'UseDevelopmentStorage=true'
  await load()
})

afterEach(() => {
  vi.doUnmock('@azure/functions')
  vi.doUnmock('@azure/communication-email')
  vi.doUnmock('@azure/data-tables')
  delete process.env.STORAGE_CONNECTION_STRING
})

describe('outreach function wiring', () => {
  it('registers one anonymous function per contract route with its methods; contact and challenge are unchanged', () => {
    expect([...registrations.keys()]).toEqual(['contact', 'challenge', 'outreach-leads', 'outreach-lead', 'outreach-activities', 'outreach-import'])
    const r = (n: string) => ({ methods: registrations.get(n)!.methods, authLevel: registrations.get(n)!.authLevel, route: registrations.get(n)!.route })
    expect(r('outreach-leads')).toEqual({ methods: ['GET', 'POST'], authLevel: 'anonymous', route: OUTREACH_FUNCTION_ROUTES.leads })
    expect(r('outreach-lead')).toEqual({ methods: ['PUT', 'DELETE'], authLevel: 'anonymous', route: OUTREACH_FUNCTION_ROUTES.lead })
    expect(r('outreach-activities')).toEqual({ methods: ['GET', 'POST'], authLevel: 'anonymous', route: OUTREACH_FUNCTION_ROUTES.activities })
    expect(r('outreach-import')).toEqual({ methods: ['POST'], authLevel: 'anonymous', route: OUTREACH_FUNCTION_ROUTES.import })
    expect(r('contact')).toEqual({ methods: ['POST'], authLevel: 'anonymous', route: 'contact' })
    expect(r('challenge')).toEqual({ methods: ['GET'], authLevel: 'anonymous', route: 'challenge' })
    for (const route of Object.values(OUTREACH_FUNCTION_ROUTES)) expect(route.startsWith('admin')).toBe(false)
  })

  it('works with only STORAGE_CONNECTION_STRING set, creates both tables lazily, and passes params.id through', async () => {
    const anon = await call('outreach-leads', request('GET', { principal: '' }))
    expect(anon.status).toBe(401)
    expect(tablesCreated).toEqual([])

    const created = await call('outreach-leads', request('POST', { body: { organization: 'Wiring Org', email: 'w@example.test' } }))
    expect(created.status).toBe(201)
    expect(created.headers).toMatchObject({ 'Cache-Control': 'no-store' })
    expect(tablesCreated).toEqual(['outreachleads', 'outreachactivities'])
    const id = (created.jsonBody as { lead: { id: string } }).lead.id

    const act = await call('outreach-activities', request('POST', { params: { id }, body: { kind: 'call', date: '2026-12-01' } }))
    expect(act.status).toBe(201)
    expect((act.jsonBody as { lead: { status: string } }).lead.status).toBe('contacted')
    const list = await call('outreach-activities', request('GET', { params: { id } }))
    expect((list.jsonBody as { activities: unknown[] }).activities).toHaveLength(1)

    expect((await call('outreach-lead', request('DELETE', { params: { id } }))).status).toBe(204)
    expect((await call('outreach-lead', request('DELETE', { params: { id } }))).status).toBe(404)
    expect(tablesCreated).toEqual(['outreachleads', 'outreachactivities']) // cached after the first use
  })

  it('returns 500 Storage not configured when STORAGE_CONNECTION_STRING is missing', async () => {
    delete process.env.STORAGE_CONNECTION_STRING
    const res = await call('outreach-leads', request('GET'))
    expect(res).toMatchObject({ status: 500, headers: { 'Cache-Control': 'no-store' }, jsonBody: { error: 'Storage not configured' } })
    expect(log.mock.calls.some((c) => String(c[0]).includes('STORAGE_CONNECTION_STRING'))).toBe(true)
  })

  it('answers 413 for an oversized body', async () => {
    const res = await call('outreach-import', request('POST', { body: { leads: [{ organization: 'x'.repeat(40 * 1024) }] } }))
    expect(res).toMatchObject({ status: 413, headers: { 'Cache-Control': 'no-store' } })
  })
})
