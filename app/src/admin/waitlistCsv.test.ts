import { describe, expect, it } from 'vitest';
import { entriesToCsv } from './waitlistCsv';
import type { WaitlistEntry } from './waitlistContract';

const entry: WaitlistEntry = {
  id: 'w1',
  name: 'Ann Lee',
  email: 'ann@acme.com',
  orgType: 'ministry',
  agentStage: 'ci_production',
  tools: ['claude_code', 'azure'],
  help: 'adoption_sprint',
  goal: 'Ship faster',
  start: 'this_month',
  budget: '15k_plus',
  source: { ref: 'blog', utmSource: 'news', utmCampaign: 'launch' },
  score: 8,
  tier: 'hot',
  tags: ['ministry'],
  status: 'call_booked',
  outcome: 'pilot',
  notes: 'note',
  consentAt: '2026-12-02T00:00:00.000Z',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-03T00:00:00.000Z',
  submissions: 2,
  promotedLeadId: '',
};

const HEADER =
  'createdAt,name,email,score,tier,tags,status,outcome,orgType,agentStage,tools,help,goal,start,budget,ref,utmSource,utmCampaign,submissions,notes';

describe('entriesToCsv', () => {
  it('writes only the header for no entries', () => {
    expect(entriesToCsv([])).toBe(`${HEADER}\r\n`);
  });

  it('writes option labels, with tools joined by "; "', () => {
    expect(entriesToCsv([entry])).toBe(
      `${HEADER}\r\n2026-12-01T00:00:00.000Z,Ann Lee,ann@acme.com,8,hot,ministry,call_booked,pilot,Ministry or nonprofit,` +
        'Agents in CI or production,Claude Code; Azure,Adoption Sprint,Ship faster,This month,$15k+,blog,news,launch,2,note\r\n',
    );
  });

  it.each(['=', '+', '-', '@', '\t', '\r'])('guards a cell starting with %j', (start) => {
    const csv = entriesToCsv([{ ...entry, name: `${start}cmd` }]);
    expect(csv).toContain(`'${start}cmd`);
  });

  it('quotes commas, quotes and line breaks', () => {
    const csv = entriesToCsv([{ ...entry, goal: 'a, "b"', notes: 'line1\nline2' }]);
    expect(csv).toContain(',"a, ""b""",');
    expect(csv).toContain(',"line1\nline2"\r\n');
  });
});
