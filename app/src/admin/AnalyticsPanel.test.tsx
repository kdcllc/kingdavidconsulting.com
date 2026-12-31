import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AnalyticsPanel from './AnalyticsPanel';
import type { AnalyticsClient } from './analyticsApi';
import type { AnalyticsReport } from './analyticsContract';
import { ApiError, NotAuthorizedError } from './api';

const TODAY = '2026-12-12';

const makeReport = (overrides: Partial<AnalyticsReport> = {}): AnalyticsReport => ({
  site: 'all',
  from: '2026-12-11',
  to: TODAY,
  totals: { views: 42, uniques: 17 },
  days: [
    { date: '2026-12-11', views: 30, uniques: 12 },
    { date: TODAY, views: 12, uniques: 5 },
  ],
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

  it('shows the empty state when there are no views', async () => {
    setup(async () => makeReport({ totals: { views: 0, uniques: 0 } }));
    expect(await screen.findByText('No page views in this range')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('renders totals, the chart, seven tables with fallbacks, Show all and the footnote', async () => {
    setup(async () => makeReport());
    const chart = await screen.findByRole('img');
    expect(chart).toHaveAccessibleName('Page views per day from 2026-12-11 to 2026-12-12: 42 views in total');
    expect([...chart.querySelectorAll('rect > title')].map((t) => t.textContent)).toEqual(['2026-12-11: 30 views', '2026-12-12: 12 views']);
    const totals = screen.getByRole('list', { name: 'Analytics totals' });
    expect(
      within(totals)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['42Views', '17Daily uniques (summed)']);
    expect(screen.getAllByRole('table').map((t) => t.querySelector('caption')?.textContent)).toEqual([
      'Top pages',
      'Referrers',
      'Countries',
      'Devices',
      'Browsers',
      'Operating systems',
      'UTM sources',
    ]);
    expect(within(table('Referrers')).getByRole('rowheader')).toHaveTextContent('Direct / none');
    expect(within(table('Countries')).getByRole('rowheader')).toHaveTextContent('Unknown');

    expect(within(table('Top pages')).getAllByRole('rowheader')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Show all Top pages' }));
    expect(within(table('Top pages')).getAllByRole('rowheader')).toHaveLength(12);
    fireEvent.click(screen.getByRole('button', { name: 'Show fewer Top pages' }));
    expect(within(table('Top pages')).getAllByRole('rowheader')).toHaveLength(10);
    expect(screen.getAllByRole('button')).toHaveLength(1);

    expect(screen.getByText(/Country data/)).toHaveTextContent('Country data: IP geolocation by DB-IP (db-ip.com), CC BY 4.0.');
  });

  it('refetches when the site or range changes', async () => {
    const { client } = setup(async () => makeReport());
    await screen.findByRole('img');
    expect(client.report).toHaveBeenLastCalledWith({ site: 'all', from: '2026-11-13', to: TODAY });

    fireEvent.change(screen.getByLabelText('Site'), { target: { value: 'blog' } });
    expect(screen.getByRole('status')).toHaveTextContent('Loading analytics…');
    await screen.findByRole('img');
    expect(client.report).toHaveBeenLastCalledWith({ site: 'blog', from: '2026-11-13', to: TODAY });

    fireEvent.change(screen.getByLabelText('Range'), { target: { value: '7' } });
    await screen.findByRole('img');
    expect(client.report).toHaveBeenLastCalledWith({ site: 'blog', from: '2026-12-06', to: TODAY });
    expect(client.report).toHaveBeenCalledTimes(3);
  });
});
