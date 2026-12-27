import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, vi } from 'vitest';
import App from '../App';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const appCss = readFileSync(resolve(import.meta.dirname, '../App.css'), 'utf8');

// Cross-task regression tests for the cleanup-ux-seo goal. No network access.

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]')));
});

describe('cleanup-ux-seo: App.css contract', () => {
  it.each(['--focus-ring', '.visually-hidden', '.contact-form__hint', '.contact-form__counter', 'main:focus'])('defines %s', (token) => {
    expect(appCss).toContain(token);
  });

  it('uses light text on a light tint for kickers on dark backgrounds', () => {
    const rule = appCss.match(/\.hero \.hero-eyebrow,\s*\.pillar-cta-card \.section-kicker \{([^}]*)\}/)?.[1] ?? '';
    expect(rule).toMatch(/(?<![-\w])color:\s*var\(--text-light\);/);
    expect(rule).toMatch(/background:\s*rgba\(255, 255, 255, 0\.08\);/);
  });

  it('no longer contains .contact-direct-link', () => {
    expect(appCss).not.toContain('.contact-direct-link');
  });
});

describe('cleanup-ux-seo: route-change focus', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  it('moves focus to #main-content after navigating from /services via a footer link', () => {
    const { container } = renderAt('/services');
    expect(document.activeElement).not.toBe(container.querySelector('#main-content'));
    const footer = container.querySelector('footer') as HTMLElement;
    fireEvent.click(within(footer).getByRole('link', { name: 'Pricing' }));
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(document.activeElement).toBe(container.querySelector('#main-content'));
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  });
});

describe('cleanup-ux-seo: external links announce a new tab', () => {
  it.each(['/', '/ai-strategy-roadmap', '/azure-migration-modernization'])(
    'every target=_blank link at %s says it opens in a new tab',
    (path) => {
      const { container } = renderAt(path);
      const blank = [...container.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')];
      expect(blank.length).toBeGreaterThan(0);
      for (const a of blank) {
        expect(a.getAttribute('rel') ?? '').toContain('noopener');
        expect(a, a.outerHTML).toHaveAccessibleName(/opens in a new tab/i);
        expect(a.querySelector('.visually-hidden'), a.outerHTML).not.toBeNull();
      }
    },
  );

  it('exposes the hint in the accessible name of the Blog links', () => {
    renderAt('/');
    const blogLinks = screen.getAllByRole('link', { name: /Blog/ });
    expect(blogLinks.length).toBeGreaterThan(0);
    for (const l of blogLinks) expect(l).toHaveAccessibleName(/opens in a new tab/i);
  });
});

describe('cleanup-ux-seo: footer navigation', () => {
  it('links to the new IA and not to the removed routes', () => {
    const { container } = renderAt('/');
    const footer = within(container.querySelector('footer') as HTMLElement);
    expect(footer.getByRole('link', { name: 'Pricing' })).toHaveAttribute('href', '/pricing');
    expect(footer.getByRole('link', { name: 'Work' })).toHaveAttribute('href', '/work');
    expect(footer.getByRole('link', { name: 'Ministries & Nonprofits' })).toHaveAttribute('href', '/for-ministries');
    for (const old of ['/case-studies', '/projects', '/clients']) {
      expect(container.querySelector(`footer a[href="${old}"]`)).toBeNull();
    }
  });
});
