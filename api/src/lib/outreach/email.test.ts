// Unit tests for proposal-email settings, unsubscribe tokens and the message builder.
import { describe, expect, it } from 'vitest'
import {
  COMPANY_LINE,
  DEFAULT_SITE_ORIGIN,
  buildProposalEmail,
  readEmailConfig,
  unsubscribeToken,
  unsubscribeUrl,
  verifyUnsubscribeToken,
  type EmailConfig,
} from './email.js'

const ENV = {
  OUTREACH_MAIL_FROM: 'sender@example.test',
  OUTREACH_SENDER_NAME: 'Test Sender',
  OUTREACH_REPLY_TO: 'replies@example.test',
  OUTREACH_POSTAL_ADDRESS: '1 Test Street, Testville',
  UNSUBSCRIBE_SECRET: 'unit-test-secret',
}
const LEAD_ID = '00000000-0000-4000-8000-000000000042'

describe('readEmailConfig', () => {
  it('reads every setting and defaults SITE_ORIGIN', () => {
    expect(readEmailConfig(ENV)).toEqual({
      mailFrom: 'sender@example.test',
      senderName: 'Test Sender',
      replyTo: 'replies@example.test',
      postalAddress: '1 Test Street, Testville',
      unsubscribeSecret: 'unit-test-secret',
      siteOrigin: DEFAULT_SITE_ORIGIN,
    })
    expect(readEmailConfig({ ...ENV, SITE_ORIGIN: 'http://localhost:4280/' })?.siteOrigin).toBe('http://localhost:4280')
  })

  it('returns null when any required setting is missing or blank', () => {
    for (const key of Object.keys(ENV)) {
      expect(readEmailConfig({ ...ENV, [key]: undefined })).toBeNull()
      expect(readEmailConfig({ ...ENV, [key]: '   ' })).toBeNull()
    }
  })
})

describe('unsubscribe tokens', () => {
  it('round-trips a lead id', () => {
    const t = unsubscribeToken('s1', LEAD_ID)
    expect(t.startsWith(`${LEAD_ID}.`)).toBe(true)
    expect(verifyUnsubscribeToken('s1', t)).toBe(LEAD_ID)
  })

  it('rejects tampered, malformed and other-secret tokens', () => {
    const t = unsubscribeToken('s1', LEAD_ID)
    const other = '00000000-0000-4000-8000-000000000043'
    const flipped = t.slice(0, -1) + (t.endsWith('A') ? 'B' : 'A')
    for (const bad of [
      flipped,
      `${other}${t.slice(LEAD_ID.length)}`,
      unsubscribeToken('s2', LEAD_ID),
      LEAD_ID,
      `.${t.split('.')[1]}`,
      `not-a-uuid.${t.split('.')[1]}`,
      `${LEAD_ID}.bad mac!`,
      `${LEAD_ID}.`,
      '',
      42,
      null,
    ]) {
      expect(verifyUnsubscribeToken('s1', bad)).toBeNull()
    }
    expect(verifyUnsubscribeToken('', t)).toBeNull()
  })

  it('builds the unsubscribe link on the site origin', () => {
    const config = readEmailConfig(ENV) as EmailConfig
    expect(unsubscribeUrl(config, LEAD_ID)).toBe(
      `${DEFAULT_SITE_ORIGIN}/api/unsubscribe?t=${encodeURIComponent(unsubscribeToken(ENV.UNSUBSCRIBE_SECRET, LEAD_ID))}`,
    )
  })
})

describe('buildProposalEmail', () => {
  const config = readEmailConfig(ENV) as EmailConfig
  const lead = { id: LEAD_ID, email: 'dana@example.org' }

  it('sends to the lead only, with reply-to, footer, unsubscribe line and headers', () => {
    const { message, preview } = buildProposalEmail({ config, lead, draft: { subject: 'Hello', body: 'Hi Dana,\n\nBody.', proposalUrl: '' } })
    const url = unsubscribeUrl(config, LEAD_ID)
    expect(message.senderAddress).toBe('sender@example.test')
    expect(message.recipients).toEqual({ to: [{ address: 'dana@example.org' }] })
    expect(message.replyTo).toEqual([{ address: 'replies@example.test' }])
    expect(message.headers).toEqual({ 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' })
    const text = `Hi Dana,\n\nBody.\n\nTest Sender\n${COMPANY_LINE}\n1 Test Street, Testville\n\nUnsubscribe: ${url}\n`
    expect(message.content.plainText).toBe(text)
    expect(message.content.subject).toBe('Hello')
    expect(text).not.toContain('Proposal:')
    expect(preview).toEqual({
      to: 'dana@example.org',
      from: 'Test Sender <sender@example.test>',
      replyTo: 'replies@example.test',
      subject: 'Hello',
      text,
    })
  })

  it('adds the proposal line only when a link is set', () => {
    const { preview } = buildProposalEmail({ config, lead, draft: { subject: 'S', body: 'B', proposalUrl: 'https://example.com/p' } })
    expect(preview.text.startsWith('B\n\nProposal: https://example.com/p\n\nTest Sender\n')).toBe(true)
  })

  it('escapes the HTML copy of the text', () => {
    const { message } = buildProposalEmail({ config, lead, draft: { subject: 'S', body: '<script>"x" & \'y\'</script>', proposalUrl: '' } })
    expect(message.content.html).toContain('&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;')
    expect(message.content.html).not.toContain('<script>')
    expect(message.content.html?.startsWith('<div style="white-space:pre-wrap">')).toBe(true)
  })
})
