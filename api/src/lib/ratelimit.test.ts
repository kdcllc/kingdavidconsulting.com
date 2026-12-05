import { describe, expect, it, vi } from 'vitest'
import { RATE_WINDOW_MS, createRateLimiter, type TableLike } from './ratelimit.js'
import { hashIp } from './ip.js'

function fakeTable() {
  const rows = new Map<string, Record<string, unknown>>()
  const table: TableLike = {
    async getEntity(_pk, rk) {
      const r = rows.get(rk)
      if (!r) throw Object.assign(new Error('nf'), { statusCode: 404 })
      return r
    },
    async upsertEntity(e) {
      rows.set(e.rowKey as string, e)
    },
    async deleteEntity(_pk, rk) {
      rows.delete(rk)
    },
    async *listEntities() {
      for (const r of [...rows.values()]) yield r as { partitionKey?: string; rowKey?: string; windowStart?: number }
    },
  }
  return { rows, table }
}

describe('rate limiter', () => {
  it('allows under the limit and blocks at 5', async () => {
    const { table } = fakeTable()
    const lim = createRateLimiter({ table, now: () => 1000 })
    for (let i = 0; i < 5; i++) expect(await lim.check('k')).toBe(true)
    expect(await lim.check('k')).toBe(false)
    expect(await lim.check('other')).toBe(true)
  })
  it('rolls over into a new window and cleans old rows', async () => {
    const { table, rows } = fakeTable()
    let t = 1000
    const lim = createRateLimiter({ table, now: () => t })
    for (let i = 0; i < 5; i++) await lim.check('k')
    expect(await lim.check('k')).toBe(false)
    t = RATE_WINDOW_MS + 5
    expect(await lim.check('k')).toBe(true)
    t = RATE_WINDOW_MS * 3 + 5
    expect(await lim.check('k')).toBe(true)
    expect([...rows.keys()].some((k) => k.endsWith('-0'))).toBe(false)
    expect(rows.get(`k-${RATE_WINDOW_MS * 3}`)?.partitionKey).toBe('rl')
  })
  it('fails open and logs only the code on table errors', async () => {
    const log = vi.fn()
    const table = {
      getEntity: async () => {
        throw Object.assign(new Error('secret detail'), { statusCode: 503 })
      },
    } as unknown as TableLike
    const lim = createRateLimiter({ table, now: () => 1, log })
    expect(await lim.check('k')).toBe(true)
    expect(log).toHaveBeenCalledWith('ratelimit table error; failing open', 503)
  })
  it('ignores cleanup errors', async () => {
    const { table } = fakeTable()
    table.listEntities = () => {
      throw new Error('x')
    }
    expect(await createRateLimiter({ table, now: () => 1 }).check('k')).toBe(true)
  })
})

describe('hashIp', () => {
  it('is a salted sha256 hex that hides the ip', () => {
    const h = hashIp('1.2.3.4', 'salt')
    expect(h).toMatch(/^[0-9a-f]{64}$/)
    expect(h).not.toContain('1.2.3.4')
    expect(hashIp('1.2.3.4', 'other')).not.toBe(h)
    expect(hashIp('1.2.3.4', 'salt')).toBe(h)
  })
})
