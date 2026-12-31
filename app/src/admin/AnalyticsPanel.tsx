import { useEffect, useId, useState } from 'react';
import { NotAuthorizedError, SignedOutError } from './api';
import type { AnalyticsClient } from './analyticsApi';
import { SITES } from './analyticsContract';
import type { AnalyticsReport, CountRow, ReportQuery, Site } from './analyticsContract';

interface AnalyticsPanelProps {
  client: AnalyticsClient;
  /** Last day of the range (YYYY-MM-DD). Defaults to the current UTC date, because report days are UTC. */
  today?: string | undefined;
  /** Receives signed-out and forbidden errors. */
  onAuthError: (err: unknown) => void;
}

const SITE_LABELS: Record<Site, string> = { main: 'Main site', blog: 'Blog' };
const RANGES = [7, 30, 90] as const;
const TOP_ROWS = 10;
const DAY_MS = 86_400_000;
const BAR_STEP = 10;
const CHART_HEIGHT = 100;

const TABLES: {
  field: 'paths' | 'referrers' | 'countries' | 'devices' | 'browsers' | 'os' | 'utmSources';
  caption: string;
  blank: string;
}[] = [
  { field: 'paths', caption: 'Top pages', blank: 'None' },
  { field: 'referrers', caption: 'Referrers', blank: 'Direct / none' },
  { field: 'countries', caption: 'Countries', blank: 'Unknown' },
  { field: 'devices', caption: 'Devices', blank: 'Unknown' },
  { field: 'browsers', caption: 'Browsers', blank: 'Unknown' },
  { field: 'os', caption: 'Operating systems', blank: 'Unknown' },
  { field: 'utmSources', caption: 'UTM sources', blank: 'None' },
];

const startOfRange = (to: string, days: number): string =>
  new Date(Date.parse(`${to}T00:00:00Z`) - (days - 1) * DAY_MS).toISOString().slice(0, 10);

const CountTable = ({ caption, blank, rows }: { caption: string; blank: string; rows: CountRow[] }) => {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? rows : rows.slice(0, TOP_ROWS);
  return (
    <div className="admin-analytics__card">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <caption>{caption}</caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Views</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.key || blank}</th>
                <td>{row.views}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={2}>No data</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {rows.length > TOP_ROWS ? (
        <button type="button" className="admin-button admin-button--quiet" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show fewer' : 'Show all'} <span className="admin-sr-only">{caption}</span>
        </button>
      ) : null}
    </div>
  );
};

const DayChart = ({ report }: { report: AnalyticsReport }) => {
  const max = Math.max(1, ...report.days.map((d) => d.views));
  return (
    <figure className="admin-analytics__figure">
      <svg
        className="admin-analytics__chart"
        role="img"
        aria-label={`Page views per day from ${report.from} to ${report.to}: ${report.totals.views} views in total`}
        viewBox={`0 0 ${report.days.length * BAR_STEP} ${CHART_HEIGHT}`}
        preserveAspectRatio="none"
      >
        {report.days.map((d, i) => {
          const height = (d.views / max) * CHART_HEIGHT;
          return (
            <rect key={d.date} x={i * BAR_STEP + 1} y={CHART_HEIGHT - height} width={BAR_STEP - 2} height={height}>
              <title>{`${d.date}: ${d.views} views`}</title>
            </rect>
          );
        })}
      </svg>
      <figcaption className="admin-hint">
        {report.from} to {report.to}
      </figcaption>
    </figure>
  );
};

const Report = ({ report }: { report: AnalyticsReport }) => {
  if (report.totals.views === 0) return <p className="admin-empty">No page views in this range</p>;
  const stats: [string, string, number][] = [
    ['views', 'Views', report.totals.views],
    ['uniques', 'Daily uniques (summed)', report.totals.uniques],
  ];
  return (
    <>
      <ul role="list" className="admin-stats" aria-label="Analytics totals">
        {stats.map(([key, label, count]) => (
          <li key={key} className="admin-stat" data-stat={`analytics-${key}`}>
            <span className="admin-stat__value">{count}</span>
            <span className="admin-stat__label">{label}</span>
          </li>
        ))}
      </ul>
      <DayChart report={report} />
      <div className="admin-analytics__tables">
        {TABLES.map((t) => (
          <CountTable key={t.field} caption={t.caption} blank={t.blank} rows={report[t.field]} />
        ))}
      </div>
    </>
  );
};

/** The result of one request; `key` says which controls it answers, so an older one reads as loading. */
interface Result {
  key: string;
  report: AnalyticsReport | null;
}

const AnalyticsPanel = ({ client, today, onAuthError }: AnalyticsPanelProps) => {
  const uid = useId();
  const [site, setSite] = useState<ReportQuery['site']>('all');
  const [days, setDays] = useState<number>(30);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const to = today ?? new Date().toISOString().slice(0, 10);
  const key = `${site}|${days}|${to}|${attempt}`;

  useEffect(() => {
    let active = true;
    client.report({ site, from: startOfRange(to, days), to }).then(
      (report) => {
        if (active) setResult({ key, report });
      },
      (err: unknown) => {
        if (!active) return;
        setResult({ key, report: null });
        if (err instanceof SignedOutError || err instanceof NotAuthorizedError) onAuthError(err);
      },
    );
    return () => {
      active = false;
    };
  }, [client, site, days, to, key, onAuthError]);

  const current = result?.key === key ? result : null;

  return (
    <>
      <section className="admin-toolbar" aria-label="Filter analytics">
        <div className="admin-field">
          <label htmlFor={`${uid}-site`}>Site</label>
          <select id={`${uid}-site`} value={site} onChange={(e) => setSite(e.target.value as ReportQuery['site'])}>
            <option value="all">All</option>
            {SITES.map((s) => (
              <option key={s} value={s}>
                {SITE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="admin-field">
          <label htmlFor={`${uid}-range`}>Range</label>
          <select id={`${uid}-range`} value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {RANGES.map((n) => (
              <option key={n} value={n}>
                Last {n} days
              </option>
            ))}
          </select>
        </div>
      </section>

      <div aria-busy={current === null}>
        {current === null ? (
          <p className="admin-message" role="status">
            Loading analytics…
          </p>
        ) : current.report === null ? (
          <div className="admin-message" role="alert">
            <p>Could not load the analytics. Please try again.</p>
            <button type="button" className="admin-button" onClick={() => setAttempt((n) => n + 1)}>
              Retry
            </button>
          </div>
        ) : (
          <Report report={current.report} />
        )}
      </div>

      <p className="admin-hint">
        Country data: IP geolocation by DB-IP (<a href="https://db-ip.com">db-ip.com</a>), CC BY 4.0.
      </p>
    </>
  );
};

export default AnalyticsPanel;
