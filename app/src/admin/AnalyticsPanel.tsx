import { useEffect, useId, useState } from 'react';
import { NotAuthorizedError, SignedOutError } from './api';
import type { AnalyticsClient } from './analyticsApi';
import { CHART_RANGES, SITES, parseCityKey } from './analyticsContract';
import type { AnalyticsReport, CountRow, PostRow, ReportQuery, Site } from './analyticsContract';
import WorldMap from './WorldMap';

interface AnalyticsPanelProps {
  client: AnalyticsClient;
  /** Last day of the range (YYYY-MM-DD). Defaults to the current UTC date, because report days are UTC. */
  today?: string | undefined;
  /** Receives signed-out and forbidden errors. */
  onAuthError: (err: unknown) => void;
}

const SITE_LABELS: Record<Site, string> = { main: 'Main site', blog: 'Blog' };
const BLOG_ORIGIN = 'https://tech.kingdavidconsulting.com';
const TOP_ROWS = 10;
const DAY_MS = 86_400_000;
const BAR_STEP = 10;
const CHART_HEIGHT = 100;

const TABLES: {
  field: 'paths' | 'referrers' | 'devices' | 'browsers' | 'os' | 'utmSources';
  caption: string;
  blank: string;
}[] = [
  { field: 'paths', caption: 'Top pages', blank: 'None' },
  { field: 'referrers', caption: 'Referrers', blank: 'Direct / none' },
  { field: 'devices', caption: 'Devices', blank: 'Unknown' },
  { field: 'browsers', caption: 'Browsers', blank: 'Unknown' },
  { field: 'os', caption: 'Operating systems', blank: 'Unknown' },
  { field: 'utmSources', caption: 'UTM sources', blank: 'None' },
];

const startOfRange = (to: string, days: number): string =>
  new Date(Date.parse(`${to}T00:00:00Z`) - (days - 1) * DAY_MS).toISOString().slice(0, 10);

const num = (n: number): string => n.toLocaleString('en-US');

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

const countryName = (code: string): string => {
  if (code === '') return 'Unknown';
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
};

interface Row {
  key: string;
  /** The first cell is the row header. */
  cells: (string | number)[];
}

const countRows = (rows: CountRow[], blank: string): Row[] => rows.map((r) => ({ key: r.key, cells: [r.key || blank, num(r.views)] }));

const cityRows = (rows: CountRow[]): Row[] =>
  rows.flatMap((r) => {
    const geo = parseCityKey(r.key);
    return geo ? [{ key: r.key, cells: [geo.city || 'Unknown', geo.region || 'Unknown', countryName(geo.country), num(r.views)] }] : [];
  });

interface DataTableProps {
  caption: string;
  columns: string[];
  rows: Row[];
  empty?: string;
}

const DataTable = ({ caption, columns, rows, empty = 'No data' }: DataTableProps) => {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? rows : rows.slice(0, TOP_ROWS);
  return (
    <div className="admin-analytics__card">
      <div className="admin-table-wrap" role="group" aria-label={`${caption} table`} tabIndex={0}>
        <table className="admin-table">
          <caption>{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.key}>
                {row.cells.map((cell, i) =>
                  i === 0 ? (
                    <th key={i} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={i}>{cell}</td>
                  ),
                )}
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>{empty}</td>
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
  const hasImported = report.days.some((d) => d.imported > 0);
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
          const importedHeight = (d.imported / max) * CHART_HEIGHT;
          const x = i * BAR_STEP + 1;
          const note = d.imported > 0 ? `, ${num(d.imported)} imported from Hashnode` : '';
          return (
            <g key={d.date} className="admin-analytics__bar">
              <title>{`${d.date}: ${num(d.views)} views${note}`}</title>
              <rect x={x} y={CHART_HEIGHT - height} width={BAR_STEP - 2} height={height - importedHeight} />
              {d.imported > 0 ? (
                <rect
                  className="admin-analytics__imported"
                  x={x}
                  y={CHART_HEIGHT - importedHeight}
                  width={BAR_STEP - 2}
                  height={importedHeight}
                />
              ) : null}
            </g>
          );
        })}
      </svg>
      <figcaption className="admin-hint admin-legend">
        <span>
          {report.from} to {report.to}
        </span>
        {hasImported ? (
          <>
            <span>
              <span className="admin-legend__swatch admin-legend__swatch--views" aria-hidden="true" /> Counted here
            </span>
            <span>
              <span className="admin-legend__swatch admin-legend__swatch--imported" aria-hidden="true" /> Imported from Hashnode
            </span>
          </>
        ) : null}
      </figcaption>
    </figure>
  );
};

const ArticleTable = ({ posts }: { posts: PostRow[] }) => (
  <div className="admin-analytics__card admin-analytics__articles">
    <div className="admin-table-wrap" role="group" aria-label="Articles table" tabIndex={0}>
      <table className="admin-table">
        <caption>Articles</caption>
        <thead>
          <tr>
            <th scope="col">Article</th>
            <th scope="col">Read time</th>
            <th scope="col">Views</th>
            <th scope="col">All-time</th>
          </tr>
        </thead>
        <tbody>
          {posts.map((post) => (
            <tr key={post.slug}>
              <th scope="row">
                <a className="admin-analytics__post" href={`${BLOG_ORIGIN}/${post.slug}`} title={post.title}>
                  {post.title}
                </a>
              </th>
              <td>{post.minutes === null ? '—' : `${post.minutes} min read`}</td>
              <td>{num(post.views)}</td>
              <td>{num(post.allTime)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

const StatList = ({ label, stats }: { label: string; stats: [string, string, number][] }) => (
  <ul role="list" className="admin-stats" aria-label={label}>
    {stats.map(([key, text, count]) => (
      <li key={key} className="admin-stat" data-stat={`analytics-${key}`}>
        <span className="admin-stat__value">{num(count)}</span>
        <span className="admin-stat__label">{text}</span>
      </li>
    ))}
  </ul>
);

const importedThrough = (date: string): string =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** The 7-day, 30-day and all-time figures are fixed windows; everything else follows the selected range. */
const Report = ({ report, rangeDays }: { report: AnalyticsReport; rangeDays: number }) => {
  const { windows, baseline } = report;
  const inRange = report.totals.views > 0;
  const aiTotal = report.aiReferrers.reduce((sum, r) => sum + r.views, 0);
  return (
    <>
      {inRange || windows.allTime > 0 ? (
        <>
          <StatList
            label="Analytics totals"
            stats={[
              ['last7', 'Views, last 7 days', windows.last7],
              ['last30', 'Views, last 30 days', windows.last30],
              ['alltime', 'All-time views', windows.allTime],
              ['uniques', `Unique visitors, last ${rangeDays} days`, report.totals.uniques],
            ]}
          />
          {baseline ? (
            <p className="admin-hint admin-analytics__note">
              Includes {num(baseline.allTime)} views imported from Hashnode (through {importedThrough(baseline.through)}).
            </p>
          ) : null}
        </>
      ) : null}
      {inRange ? <DayChart report={report} /> : <p className="admin-empty">No page views in this range</p>}
      {report.posts.length > 0 ? <ArticleTable posts={report.posts} /> : null}
      {inRange ? (
        <>
          <WorldMap
            countries={report.countries}
            cities={report.cities}
            countryName={countryName}
            label={`World map of page views by country and city from ${report.from} to ${report.to}`}
          />
          <div className="admin-analytics__tables">
            <DataTable
              caption="Top countries"
              columns={['Country', 'Views']}
              rows={report.countries.map((r) => ({ key: r.key, cells: [countryName(r.key), num(r.views)] }))}
            />
            <DataTable caption="Top cities" columns={['City', 'Region', 'Country', 'Views']} rows={cityRows(report.cities)} />
          </div>
          <StatList label="AI assistant totals" stats={[['ai', 'AI assistant referrals', aiTotal]]} />
          <div className="admin-analytics__tables">
            <DataTable
              caption="AI assistants"
              columns={['Assistant', 'Views']}
              rows={countRows(report.aiReferrers, 'Unknown')}
              empty="No AI assistant referrals in this range"
            />
          </div>
          <div className="admin-analytics__tables">
            {TABLES.map((t) => (
              <DataTable key={t.field} caption={t.caption} columns={['Name', 'Views']} rows={countRows(report[t.field], t.blank)} />
            ))}
          </div>
        </>
      ) : null}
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
            {CHART_RANGES.map((n) => (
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
          <Report report={current.report} rangeDays={days} />
        )}
      </div>

      <p className="admin-hint">
        Location data: IP geolocation by DB-IP (<a href="https://db-ip.com">db-ip.com</a>), CC BY 4.0. Map: Natural Earth.
      </p>
    </>
  );
};

export default AnalyticsPanel;
