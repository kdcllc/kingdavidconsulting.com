import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AnalyticsPanel from './AnalyticsPanel';
import type { AnalyticsClient } from './analyticsApi';
import type { AnalyticsReport } from './analyticsContract';
import { ApiError, NotAuthorizedError, SignedOutError } from './api';

const TODAY = '2026-12-12';

const makeReport = (overrides: Partial<AnalyticsReport> = {}): AnalyticsReport => ({
  site: 'all',
  from: '2026-12-11',
  to: TODAY,
  totals: { views: 42, uniques: 17 },
  days: [
    { date: '2026-12-11', views: 30, uniques: 12, imported: 10 },
    { date: TODAY, views: 12, uniques: 5, imported: 0 },
  ],
  windows: { last7: 1234, last30: 2345, allTime: 3456 },
  cities: [
    { key: 'US|Texas|Austin|30.27|-97.74', views: 5 },
    { key: 'US|Ohio|Nowhere||', views: 2 },
  ],
  aiReferrers: [
    { key: 'ChatGPT', views: 1000 },
    { key: 'Claude', views: 3 },
  ],
  posts: [
    { slug: 'first-post', title: 'First post', minutes: 4, views: 7, allTime: 1500, imported: 1400 },
    { slug: 'second-post', title: 'Second post', minutes: null, views: 1, allTime: 2, imported: 0 },
  ],
  baseline: { source: 'hashnode', through: '2026-12-31', allTime: 1883 },
  paths: Array.from({ length: 12 }, (_, i) => ({ key: `/page-${i}`, views: 20 - i })),
  referrers: [{ key: '', views: 9 }],
  countries: [{ key: '', views: 8 }],
  devices: [{ key: 'desktop', views: 42 }],
  browsers: [{ key: 'firefox', views: 42 }],
  os: [{ key: 'linux', views: 42 }],
  utmSources: [],
  ...overrides,
});

const setup = (report: AnalyticsClient['report']) => {
  const client = { report: vi.fn(report) };
  const onAuthError = vi.fn();
  render(<AnalyticsPanel client={client} today={TODAY} onAuthError={onAuthError} />);
  return { client, onAuthError };
};

const table = (name: string) => screen.getByRole('table', { name });

describe('AnalyticsPanel', () => {
  it('shows a busy loading state while the report is pending', () => {
    setup(() => new Promise(() => {}));
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Loading analytics…');
    expect(status.parentElement).toHaveAttribute('aria-busy', 'true');
  });

  it('shows an error and loads again on Retry', async () => {
    let fail = true;
    const { client, onAuthError } = setup(async () => {
      if (fail) throw new ApiError(500);
      return makeReport();
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the analytics.');
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('table', { name: 'Top pages' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(client.report).toHaveBeenCalledTimes(2);
    expect(onAuthError).not.toHaveBeenCalled();
  });

  it('passes a forbidden error up', async () => {
    const error = new NotAuthorizedError();
    const { onAuthError } = setup(async () => {
      throw error;
    });
    await screen.findByRole('alert');
    expect(onAuthError).toHaveBeenCalledWith(error);
  });

  it('passes a signed-out error up', async () => {
    const error = new SignedOutError();
    const { onAuthError } = setup(async () => {
      throw error;
    });
    await screen.findByRole('alert');
    expect(onAuthError).toHaveBeenCalledWith(error);
  });

  const daysOf = (...views: number[]) => views.map((v, i) => ({ date: `2026-12-0${i + 1}`, views: v, uniques: 0, imported: 0 }));
  const chartOf = () => screen.findByRole('group', { name: /^Page views per day/ });
  const ticksOf = (chart: Element) => [...chart.parentElement!.querySelectorAll('.admin-analytics__tick')].map((t) => t.textContent);

  it.each([
    [37, ['0', '20', '40']],
    [60, ['0', '20', '40', '60']],
    [61, ['0', '25', '50', '75']],
    [1, ['0', '1', '2']],
    [1201, ['0', '500', '1,000', '1,500']],
  ])('labels the gridlines for a highest day of %i', async (max, labels) => {
    setup(async () => makeReport({ days: daysOf(3 > max ? 0 : 3, max) }));
    const chart = await chartOf();
    expect(ticksOf(chart)).toEqual(labels);
    expect(chart.querySelectorAll('.admin-analytics__gridline')).toHaveLength(labels.length);
  });

  it('draws a 0 axis and no NaN geometry when every day is zero', async () => {
    setup(async () => makeReport({ days: daysOf(0, 0) }));
    const chart = await chartOf();
    expect(ticksOf(chart)).toEqual(['0']);
    expect(chart.outerHTML).not.toMatch(/NaN|Infinity/);
  });

  it('is one tab stop whose arrow, Home and End keys move between bars and show the count', async () => {
    setup(async () => makeReport({ days: daysOf(1, 1500, 0) }));
    const chart = await chartOf();
    const bars = within(chart).getAllByRole('img');
    const readout = () => chart.closest('figure')!.querySelector('.admin-analytics__readout')!.textContent;
    const stops = () => bars.map((b) => b.getAttribute('tabindex'));
    expect(bars.map((b) => b.getAttribute('aria-label'))).toEqual(['2026-12-01: 1 view', '2026-12-02: 1,500 views', '2026-12-03: 0 views']);
    expect(stops()).toEqual(['0', '-1', '-1']);

    act(() => bars[0]!.focus());
    expect(readout()).toBe('2026-12-01: 1 view');
    expect(chart.querySelector('.admin-analytics__ring')).toHaveAttribute('x', '0');
    fireEvent.keyDown(bars[0]!, { key: 'ArrowRight' });
    expect(bars[1]).toHaveFocus();
    expect(readout()).toBe('2026-12-02: 1,500 views');
    expect(stops()).toEqual(['-1', '0', '-1']);
    fireEvent.keyDown(bars[1]!, { key: 'End' });
    expect(bars[2]).toHaveFocus();
    fireEvent.keyDown(bars[2]!, { key: 'ArrowRight' });
    expect(bars[2]).toHaveFocus();
    fireEvent.keyDown(bars[2]!, { key: 'Home' });
    expect(bars[0]).toHaveFocus();

    fireEvent.mouseEnter(bars[1]!);
    expect(readout()).toBe('2026-12-02: 1,500 views');
    fireEvent.mouseLeave(chart);
    expect(readout()).toBe('2026-12-01: 1 view');
    act(() => bars[0]!.blur());
    expect(readout()).toMatch(/^Point at or tap a bar/);
    expect(chart.querySelector('.admin-analytics__ring')).toBeNull();
  });

  it('ring only for keyboard focus', async () => {
    setup(async () => makeReport());
    const chart = await screen.findByRole('group', { name: /^Page views per day/ });
    const bars = within(chart).getAllByRole('img');
    const ring = () => chart.querySelector('.admin-analytics__ring');

    // Tab: focus arrives with no mouse down.
    act(() => bars[0]!.focus());
    expect(ring()).toHaveAttribute('x', '0');
    act(() => bars[0]!.blur());

    // Pointer: mouse down, then the focus it causes.
    fireEvent.mouseDown(bars[0]!);
    act(() => bars[0]!.focus());
    fireEvent.mouseUp(bars[0]!);
    expect(bars[0]).toHaveFocus();
    expect(ring()).toBeNull();

    // Window switch and back: the clicked bar stays the active element, and still has no ring.
    fireEvent.blur(bars[0]!);
    fireEvent.focus(bars[0]!);
    expect(bars[0]).toHaveFocus();
    expect(ring()).toBeNull();

    // Arrow keys from a clicked bar.
    fireEvent.keyDown(bars[0]!, { key: 'ArrowRight' });
    expect(ring()).toHaveAttribute('x', '10');

    // A click on the keyboard-focused bar drops the ring; a key that does not move brings it back.
    fireEvent.mouseDown(bars[1]!);
    expect(ring()).toBeNull();
    fireEvent.mouseUp(bars[1]!);
    fireEvent.keyDown(bars[1]!, { key: 'End' });
    expect(ring()).toHaveAttribute('x', '10');
  });

  it('gives screen readers the day data once, from the labelled bars', async () => {
    setup(async () => makeReport({ days: daysOf(1500, 12) }));
    const chart = await screen.findByRole('group', { name: /^Page views per day/ });
    expect(chart).toHaveAccessibleName(/from 2026-12-11 to 2026-12-12: .*Use the arrow keys to move between days\.$/);
    expect(
      within(chart)
        .getAllByRole('img')
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual(['2026-12-01: 1,500 views', '2026-12-02: 12 views']);
    expect(screen.queryByRole('table', { name: 'Views per day' })).toBeNull();
  });

  const NOTE = 'Visits between kingdavidconsulting.com and the blog are shown as referrers from 1 January 2027.';

  it('notes under Referrers that the range starts before cross-site referrers were recorded', async () => {
    setup(async () => makeReport({ from: '2026-12-31', referrersSince: '2027-01-01' }));
    await screen.findByRole('table', { name: 'Referrers' });
    expect(table('Referrers')).toHaveAccessibleDescription(NOTE);
    expect(screen.getAllByText(NOTE)).toHaveLength(1);
  });

  it.each([
    ['on the first recorded day', { from: '2027-01-01', referrersSince: '2027-01-01' }],
    ['after it', { from: '2027-01-02', referrersSince: '2027-01-01' }],
    ['when the report has no date', { from: '2026-12-11' }],
  ])('shows no referrers note %s', async (_, overrides) => {
    setup(async () => makeReport(overrides));
    await screen.findByRole('table', { name: 'Referrers' });
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('shows the empty state when there are no views', async () => {
    setup(async () =>
      makeReport({ totals: { views: 0, uniques: 0 }, windows: { last7: 0, last30: 0, allTime: 0 }, posts: [], baseline: null }),
    );
    expect(await screen.findByText('No page views in this range')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('group', { name: /^Page views per day/ })).toBeNull();
  });

  it('renders cards, the chart, the tables with fallbacks, Show all and the footnote', async () => {
    setup(async () => makeReport());
    const chart = await screen.findByRole('group', { name: /^Page views per day/ });
    expect(chart).toHaveAccessibleName(
      'Page views per day from 2026-12-11 to 2026-12-12: 42 views in total. Use the arrow keys to move between days.',
    );
    expect([...chart.querySelectorAll('.admin-analytics__bar')].map((b) => b.getAttribute('aria-label'))).toEqual([
      '2026-12-11: 30 views, 10 imported from Hashnode',
      '2026-12-12: 12 views',
    ]);
    expect(chart.querySelectorAll('.admin-analytics__imported')).toHaveLength(1);
    expect(screen.getByText('Imported from Hashnode', { selector: 'figcaption > span' })).toBeInTheDocument();
    const totals = screen.getByRole('list', { name: 'Analytics totals' });
    expect(
      within(totals)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['1,234Views, last 7 days', '2,345Views, last 30 days', '3,456All-time views', '17Unique visitors, last 30 days']);
    expect(screen.getByText(/^Includes/)).toHaveTextContent('Includes 1,883 views imported from Hashnode (through Dec 31, 2026).');
    expect(screen.getAllByRole('table').map((t) => t.querySelector('caption')?.textContent)).toEqual([
      'Articles',
      'Top countries',
      'Top cities',
      'AI assistants',
      'Top pages',
      'Referrers',
      'Devices',
      'Browsers',
      'Operating systems',
      'UTM sources',
    ]);
    expect(within(table('Referrers')).getByRole('rowheader')).toHaveTextContent('Direct / none');
    expect(within(table('Top countries')).getByRole('rowheader')).toHaveTextContent('Unknown');

    expect(within(table('Top pages')).getAllByRole('rowheader')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Show all Top pages' }));
    expect(within(table('Top pages')).getAllByRole('rowheader')).toHaveLength(12);
    fireEvent.click(screen.getByRole('button', { name: 'Show fewer Top pages' }));
    expect(within(table('Top pages')).getAllByRole('rowheader')).toHaveLength(10);
    expect(screen.getAllByRole('button')).toHaveLength(1);

    expect(screen.getByText(/Location data/)).toHaveTextContent(
      'Location data: IP geolocation by DB-IP (db-ip.com), CC BY 4.0. Map: Natural Earth.',
    );
  });

  it('refetches when the site or range changes', async () => {
    const { client } = setup(async () => makeReport());
    await screen.findByRole('group', { name: /^Page views per day/ });
    expect(client.report).toHaveBeenLastCalledWith({ site: 'all', from: '2026-11-13', to: TODAY });

    fireEvent.change(screen.getByLabelText('Site'), { target: { value: 'blog' } });
    expect(screen.getByRole('status')).toHaveTextContent('Loading analytics…');
    await screen.findByRole('group', { name: /^Page views per day/ });
    expect(client.report).toHaveBeenLastCalledWith({ site: 'blog', from: '2026-11-13', to: TODAY });

    fireEvent.change(screen.getByLabelText('Range'), { target: { value: '7' } });
    await screen.findByRole('group', { name: /^Page views per day/ });
    expect(client.report).toHaveBeenLastCalledWith({ site: 'blog', from: '2026-12-06', to: TODAY });
    expect(client.report).toHaveBeenCalledTimes(3);
  });

  it('offers the three ranges and labels the unique visitors card with the selected one', async () => {
    setup(async () => makeReport());
    await screen.findByRole('group', { name: /^Page views per day/ });
    const range = screen.getByLabelText('Range');
    expect(
      within(range)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Last 7 days', 'Last 30 days', 'Last 90 days']);
    expect(range).toHaveValue('30');
    fireEvent.change(range, { target: { value: '90' } });
    expect(await screen.findByText('Unique visitors, last 90 days')).toBeInTheDocument();
  });

  it('lists articles in API order with links, read time and both view counts', async () => {
    setup(async () => makeReport());
    const rows = within(await screen.findByRole('table', { name: 'Articles' })).getAllByRole('row');
    expect(rows.slice(1).map((r) => [...r.children].map((c) => c.textContent))).toEqual([
      ['First post', '4 min read', '7', '1,500'],
      ['Second post', '—', '1', '2'],
    ]);
    const link = screen.getByRole('link', { name: 'First post' });
    expect(link).toHaveAttribute('href', 'https://tech.kingdavidconsulting.com/first-post');
    expect(link).toHaveAttribute('title', 'First post');
    expect(link).not.toHaveAttribute('target');
  });

  it('omits the articles table and the Hashnode note when there are none', async () => {
    setup(async () => makeReport({ posts: [], baseline: null }));
    await screen.findByRole('group', { name: /^Page views per day/ });
    expect(screen.queryByRole('table', { name: 'Articles' })).toBeNull();
    expect(screen.queryByText(/^Includes/)).toBeNull();
  });

  it('keeps the fixed-window cards and articles when the range has no views', async () => {
    setup(async () => makeReport({ totals: { views: 0, uniques: 0 } }));
    expect(await screen.findByText('No page views in this range')).toBeInTheDocument();
    expect(screen.getByText('All-time views')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Articles' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /^Page views per day/ })).toBeNull();
  });

  it('totals and lists AI assistant referrals', async () => {
    setup(async () => makeReport());
    const list = await screen.findByRole('table', { name: 'AI assistants' });
    expect(
      within(list)
        .getAllByRole('rowheader')
        .map((c) => c.textContent),
    ).toEqual(['ChatGPT', 'Claude']);
    expect(screen.getByRole('list', { name: 'AI assistant totals' })).toHaveTextContent('1,003AI assistant referrals');
  });

  it('shows the AI empty state', async () => {
    setup(async () => makeReport({ aiReferrers: [] }));
    expect(await screen.findByText('No AI assistant referrals in this range')).toBeInTheDocument();
  });

  it('shows a bubble tooltip on focus and hides it on Escape', async () => {
    setup(async () => makeReport());
    const bubble = await screen.findByLabelText('Austin, Texas, United States — 5 views');
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.focus(bubble);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Austin, Texas, United States — 5 views');
    fireEvent.keyDown(bubble, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('shades countries with views, shows their tooltip and skips bubbles without coordinates', async () => {
    setup(async () =>
      makeReport({
        countries: [
          { key: 'US', views: 100 },
          { key: 'DE', views: 5 },
          { key: 'FR', views: 1 },
        ],
      }),
    );
    const map = await screen.findByRole('group', { name: /^World map/ });
    const us = screen.getByLabelText('United States — 100 views');
    expect(us).toHaveClass('admin-map__shade-5');
    expect(screen.getByLabelText('Germany — 5 views')).toHaveClass('admin-map__shade-2');
    expect(screen.getByLabelText('France — 1 view')).toHaveClass('admin-map__shade-1');
    expect(map.querySelectorAll('circle')).toHaveLength(1);
    expect(map.querySelector('circle')).toHaveAttribute('r', '18');
    fireEvent.mouseEnter(us);
    expect(screen.getByRole('tooltip')).toHaveTextContent('United States — 100 views');
    fireEvent.mouseLeave(us);
    expect(screen.queryByRole('tooltip')).toBeNull();
    const countries = within(table('Top countries')).getAllByRole('rowheader');
    expect(countries.map((c) => c.textContent)).toEqual(['United States', 'Germany', 'France']);
    expect(within(table('Top cities')).getByRole('row', { name: 'Austin Texas United States 5' })).toBeInTheDocument();
  });

  it('draws no bubbles and says so when there are no cities', async () => {
    setup(async () => makeReport({ cities: [] }));
    const map = await screen.findByRole('group', { name: /^World map/ });
    expect(map.querySelectorAll('circle')).toHaveLength(0);
    expect(within(table('Top cities')).getByRole('cell')).toHaveTextContent('No data');
  });
});
