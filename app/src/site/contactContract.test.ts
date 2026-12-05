import { describe, expect, it } from 'vitest'
import { TOPICS, validateContact, CONTACT_ENDPOINT } from './contactContract'

describe('contactContract re-export', () => {
  it('resolves the shared contract at runtime', () => {
    expect(TOPICS).toHaveLength(8)
    expect(CONTACT_ENDPOINT).toBe('/api/contact')
    expect(validateContact({}).ok).toBe(false)
  })
})
