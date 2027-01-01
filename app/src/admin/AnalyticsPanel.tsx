import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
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
  /** Shown under the table and announced as its description. */
  note?: string | undefined;
}

const DataTable = ({ caption, columns, rows, empty = 'No data', note }: DataTableProps) => {
  const noteId = useId();
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? rows : rows.slice(0, TOP_ROWS);
  return (
    <div className="admin-analytics__card">
      <div className="admin-table-wrap" role="group" aria-label={`${caption} table`} tabIndex={0}>
        <table className="admin-table" aria-describedby={note ? noteId : undefined}>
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
      {note ? (
        <p id={noteId} className="admin-hint">
          {note}
        </p>
      ) : null}
      {rows.length > TOP_ROWS ? (
        <button type="button" className="admin-button admin-button--quiet" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show fewer' : 'Show all'} <span className="admin-sr-only">{caption}</span>
        </button>
      ) : null}
    </div>
  );
};

/** 0 up to a round number at or above `max`, in 2 or 3 equal whole steps; only 0 when there is nothing to scale. */
const yTicks = (max: number): number[] => {
  if (max <= 0) return [0];
  for (let scale = 1; ; scale *= 10) {
    for (const step of [1, 2, 2.5, 5].map((n) => n * scale)) {
      if (Number.isInteger(step) && step * 3 >= max) {
        return Array.from({ length: Math.max(2, Math.ceil(max / step)) + 1 }, (_, i) => i * step);
      }
    }
  }
};

const dayText = (d: AnalyticsReport['days'][number]): string =>
  `${d.date}: ${num(d.views)} ${d.views === 1 ? 'view' : 'views'}${d.imported > 0 ? `, ${num(d.imported)} imported from Hashnode` : ''}`;

/** The bars are one tab stop (roving tabindex): Left and Right arrows, Home and End move between days. */
const DayChart = ({ report }: { report: AnalyticsReport }) => {
  const [tabStop, setTabStop] = useState(0);
  // Hover and focus are tracked apart, so ending one never drops the other's label.
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  // The ring is for keyboard users: a click or tap focuses the bar too, but does not draw it.
  const [byKeyboard, setByKeyboard] = useState(false);
  const pointerDown = useRef(false);
  // A window switch blurs the bar but leaves it the active element; the modality carries over.
  const leftWindow = useRef(false);
  const ticks = yTicks(Math.max(0, ...report.days.map((d) => d.views)));
  const top = ticks[ticks.length - 1] || 1;
  const hasImported = report.days.some((d) => d.imported > 0);
  const width = report.days.length * BAR_STEP;
  const shown = report.days[hovered ?? focused ?? -1];

  const onKeyDown = (e: KeyboardEvent<SVGGElement>, i: number) => {
    const last = report.days.length - 1;
    pointerDown.current = false;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const next = { ArrowLeft: Math.max(0, i - 1), ArrowRight: Math.min(last, i + 1), Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setByKeyboard(true);
    e.currentTarget.parentElement?.querySelectorAll<SVGGElement>('.admin-analytics__bar')[next]?.focus();
  };

  return (
    <figure className="admin-analytics__figure">
      {/* Each bar already carries this text as its name, so the visible copy is hidden from screen readers. */}
      <p className="admin-analytics__readout" aria-hidden="true">
        {shown ? dayText(shown) : 'Point at or tap a bar, or focus one and use the arrow keys, to see its count.'}
      </p>
      <div className="admin-analytics__plot">
        <div className="admin-analytics__axis" style={{ width: `${num(top).length}ch` }} aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="admin-analytics__tick" style={{ top: `${(1 - t / top) * 100}%` }}>
              {num(t)}
            </span>
          ))}
        </div>
        <svg
          className="admin-analytics__chart"
          role="group"
          aria-label={`Page views per day from ${report.from} to ${report.to}: ${report.totals.views} views in total. Use the arrow keys to move between days.`}
          viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
          preserveAspectRatio="none"
          onMouseLeave={() => setHovered(null)}
        >
          {ticks.map((t) => {
            const y = CHART_HEIGHT - (t / top) * CHART_HEIGHT;
            return <line key={t} className="admin-analytics__gridline" x1={0} x2={width} y1={y} y2={y} aria-hidden="true" />;
          })}
          {report.days.map((d, i) => {
            const height = (d.views / top) * CHART_HEIGHT;
            const importedHeight = (d.imported / top) * CHART_HEIGHT;
            const x = i * BAR_STEP + 1;
            return (
              <g
                key={d.date}
                className="admin-analytics__bar"
                role="img"
                aria-label={dayText(d)}
                tabIndex={i === tabStop ? 0 : -1}
                onMouseEnter={() => setHovered(i)}
                // Mouse down (also sent after a tap) comes before the focus it causes.
                onMouseDown={() => {
                  pointerDown.current = true;
                  setByKeyboard(false);
                }}
                onMouseUp={() => {
                  pointerDown.current = false;
                }}
                // The latest interaction wins: focus replaces a resting pointer's label.
                onFocus={() => {
                  setHovered(null);
                  setFocused(i);
                  setTabStop(i);
                  if (!leftWindow.current) setByKeyboard(!pointerDown.current);
                  leftWindow.current = false;
                }}
                onBlur={(e) => {
                  leftWindow.current = document.activeElement === e.currentTarget;
                  pointerDown.current = false;
                  setFocused(null);
                }}
                onKeyDown={(e) => onKeyDown(e, i)}
              >
                {/* The whole column answers the pointer, so short and empty days can be reached too. */}
                <rect className="admin-analytics__hit" x={i * BAR_STEP} y={0} width={BAR_STEP} height={CHART_HEIGHT} />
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
          {/* Drawn after every bar, so no neighbour covers it. */}
          {focused === null || !byKeyboard ? null : (
            <rect
              className="admin-analytics__ring"
              x={focused * BAR_STEP}
              y={0}
              width={BAR_STEP}
              height={CHART_HEIGHT}
              aria-hidden="true"
            />
          )}
        </svg>
      </div>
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
  const referrersNote =
    report.referrersSince && report.from < report.referrersSince
      ? 'Visits between kingdavidconsulting.com and the blog are shown as referrers from 1 January 2027.'
      : undefined;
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
              <DataTable
                key={t.field}
                caption={t.caption}
                columns={['Name', 'Views']}
                rows={countRows(report[t.field], t.blank)}
                note={t.field === 'referrers' ? referrersNote : undefined}
              />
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
