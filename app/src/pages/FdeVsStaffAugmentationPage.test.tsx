import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FdeVsStaffAugmentationPage } from './FdeVsStaffAugmentationPage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <FdeVsStaffAugmentationPage />
    </MemoryRouter>,
  );

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

describe('FdeVsStaffAugmentationPage', () => {
  it('has one h1 of at most 12 words', () => {
    renderPage();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toBe('Forward-deployed engineer vs staff augmentation');
    expect(words(h1.textContent ?? '')).toBeLessThanOrEqual(12);
  });

  it('has at least 500 words', () => {
    const { container } = renderPage();
    const text = Array.from(container.querySelectorAll('h1, h2, h3, p, li, summary'), (el) => el.textContent).join(' ');
    expect(words(text)).toBeGreaterThanOrEqual(500);
  });

  it('links to the required destinations', () => {
    const { container } = renderPage();
    const hrefs = Array.from(container.querySelectorAll('a'), (a) => a.getAttribute('href'));
    for (const href of ['/forward-deployed-engineer', '/pricing', '/services', '/contact']) {
      expect(hrefs).toContain(href);
    }
  });

  it('has an accessible comparison table with a caption, scoped headers and at least 7 rows', () => {
    renderPage();
    const table = screen.getByRole('table', { name: /compared with staff augmentation/ });
    const columns = within(table).getAllByRole('columnheader');
    expect(columns).toHaveLength(4);
    for (const th of columns) expect(th).toHaveAttribute('scope', 'col');
    const rows = within(table).getAllByRole('rowheader');
    expect(rows.length).toBeGreaterThanOrEqual(7);
    for (const th of rows) expect(th).toHaveAttribute('scope', 'row');
  });

  it('has at least 500 words of prose outside the table', () => {
    const { container } = renderPage();
    const prose = Array.from(container.querySelectorAll('p'), (p) => p.textContent).join(' ');
    expect(words(prose)).toBeGreaterThanOrEqual(500);
  });

  it('labels every value cell with its column for the narrow card layout', () => {
    renderPage();
    const [, ...columns] = screen.getAllByRole('columnheader').map((th) => th.textContent);
    for (const row of screen.getAllByRole('row').slice(1)) {
      const labels = within(row)
        .getAllByRole('cell')
        .map((td) => td.getAttribute('data-label'));
      expect(labels).toEqual(columns);
    }
  });

  // jsdom applies no stylesheets, so this pins the CSS file directly.
  it('stacks the table into cards up to 640px without a minimum width', () => {
    const css = readFileSync(resolve(import.meta.dirname, 'NewPages.css'), 'utf8');
    const narrow = css.slice(css.indexOf('@media (max-width: 640px)'));
    expect(narrow).toMatch(/\.comparison-table \{\s*display: block;\s*min-width: 0;/);
    expect(narrow).toMatch(/td::before \{\s*content: attr\(data-label\);/);
  });
});
