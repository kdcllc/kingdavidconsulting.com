// Immutable Hashnode history, captured on 2026-12-31 from the owner's dashboard screenshots. No storage, no network.

// The daily bar heights were read from the chart, and the placement of the four zero days inside their label gaps is
// approximate; the totals match the dashboard exactly.
const days: Readonly<Record<string, number>> = Object.freeze({
  '2026-12-02': 5,
  '2026-12-03': 3,
  '2026-12-04': 7,
  '2026-12-05': 4,
  '2026-12-06': 3,
  '2026-12-07': 0,
  '2026-12-08': 3,
  '2026-12-09': 5,
  '2026-12-10': 0,
  '2026-12-11': 3,
  '2026-12-12': 1,
  '2026-12-13': 17,
  '2026-12-14': 0,
  '2026-12-15': 12,
  '2026-12-16': 9,
  '2026-12-17': 22,
  '2026-12-18': 1,
  '2026-12-19': 4,
  '2026-12-20': 4,
  '2026-12-21': 10,
  '2026-12-22': 8,
  '2026-12-23': 9,
  '2026-12-24': 0,
  '2026-12-25': 7,
  '2026-12-26': 3,
  '2026-12-27': 5,
  '2026-12-28': 1,
  '2026-12-29': 30,
  '2026-12-30': 3,
  '2026-12-31': 7,
});

/** All-time views per blog slug. */
const posts: Readonly<Record<string, number>> = Object.freeze({
  'deploying-ravendb-accelerator-to-azure-container-apps-using-azd-up': 164,
  'forward-deployed-engineer-microsoft-partner-consulting': 143,
  'streamline-your-dev-workflow-with-azure-ai-cli-and-ai-agents-boost-productivity-and-cut-costs': 97,
  'simplifying-task-scheduling-in-net-core-with-cronscheduleraspnetcore-and-generative-ai': 90,
  'scheduling-generative-ai-jobs-inside-azure-container-apps': 89,
  'design-patterns-for-agentic-ai-systems': 75,
  'ai-agentic-design-pattern-prompt-chaining': 59,
  'unleashing-the-power-of-generative-ai-why-ravendb-is-your-ultimate-database-solution': 54,
  'ollama-model-manager-local-llm-ops': 51,
  'migrate-from-automapper-to-moedimmapper-faster-safer-easier-to-debug': 31,
  'turning-sec-filings-into-ai-fuel-inside-moedimedgars-mcp-powered-gateway-to-edgar': 26,
  'introducing-azure-rbac-role-matching-skill-md-a-practical-path-to-least-privilege-access': 16,
  'why-i-built-agent-kit': 15,
  'agent-kit-for-teams-announcing-commercial-support-for-kdcllc-skills': 7,
  'how-agent-kit-built-shir': 5,
  'how-to-hire-a-forward-deployed-engineer': 3,
});

export const HASHNODE_BASELINE = Object.freeze({
  source: 'hashnode',
  through: '2026-12-31',
  allTime: 1883,
  posts,
  days,
} as const);

/** Baseline blog views on `date` (YYYY-MM-DD); 0 outside the series. */
export function baselineViewsOn(date: string): number {
  return HASHNODE_BASELINE.days[date] ?? 0;
}

/** Baseline blog views from `from` to `to` (YYYY-MM-DD, inclusive); 0 when the range does not overlap the series. */
export function baselineViewsBetween(from: string, to: string): number {
  return Object.entries(HASHNODE_BASELINE.days).reduce((total, [date, views]) => (date >= from && date <= to ? total + views : total), 0);
}
