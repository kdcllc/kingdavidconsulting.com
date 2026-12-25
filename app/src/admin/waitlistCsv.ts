// Waitlist CSV export. Escaping and the formula-injection guard come from csv.ts.
import { csvCell } from './csv';
import { AGENT_STAGES, BUDGET_OPTIONS, HELP_OPTIONS, ORG_TYPES, START_OPTIONS, TOOLS, optionLabel } from './waitlistContract';
import type { WaitlistEntry } from './waitlistContract';

const COLUMNS: ReadonlyArray<{ header: string; value: (e: WaitlistEntry) => string }> = [
  { header: 'createdAt', value: (e) => e.createdAt },
  { header: 'name', value: (e) => e.name },
  { header: 'email', value: (e) => e.email },
  { header: 'score', value: (e) => String(e.score) },
  { header: 'tier', value: (e) => e.tier },
  { header: 'tags', value: (e) => e.tags.join('; ') },
  { header: 'status', value: (e) => e.status },
  { header: 'outcome', value: (e) => e.outcome },
  { header: 'orgType', value: (e) => optionLabel(ORG_TYPES, e.orgType) },
  { header: 'agentStage', value: (e) => optionLabel(AGENT_STAGES, e.agentStage) },
  { header: 'tools', value: (e) => e.tools.map((t) => optionLabel(TOOLS, t)).join('; ') },
  { header: 'help', value: (e) => optionLabel(HELP_OPTIONS, e.help) },
  { header: 'goal', value: (e) => e.goal },
  { header: 'start', value: (e) => optionLabel(START_OPTIONS, e.start) },
  { header: 'budget', value: (e) => optionLabel(BUDGET_OPTIONS, e.budget) },
  { header: 'ref', value: (e) => e.source.ref },
  { header: 'utmSource', value: (e) => e.source.utmSource },
  { header: 'utmCampaign', value: (e) => e.source.utmCampaign },
  { header: 'submissions', value: (e) => String(e.submissions) },
  { header: 'notes', value: (e) => e.notes },
];

/** Write waitlist entries as CSV (header row, CRLF line endings). */
export function entriesToCsv(entries: readonly WaitlistEntry[]): string {
  const lines = [COLUMNS.map((c) => csvCell(c.header)).join(',')];
  for (const entry of entries) lines.push(COLUMNS.map((c) => csvCell(c.value(entry))).join(','));
  return `${lines.join('\r\n')}\r\n`;
}
