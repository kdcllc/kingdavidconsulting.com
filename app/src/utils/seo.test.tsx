import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { pageTitle } from '../site/head';
import { CONTACT_STATUS_ROUTES, NOT_FOUND_ROUTE, absoluteUrl, getRoute } from '../site/routes';
import { RouteHead } from './seo';

const Nav = () => {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate('/services')}>
      go
    </button>
  );
};

const meta = (sel: string) => document.head.querySelector(sel)?.getAttribute('content');

afterEach(() => {
  document.head.querySelectorAll('[data-route-head]').forEach((el) => el.remove());
});

describe('RouteHead', () => {
  it('sets title, description and canonical for the current route', () => {
    render(
      <MemoryRouter initialEntries={['/about']}>
        <RouteHead />
      </MemoryRouter>,
    );
    const route = getRoute('/about')!;
    expect(document.title).toBe(pageTitle(route));
    expect(meta('meta[name="description"]')).toBe(route.description);
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(absoluteUrl('/about'));
    expect(meta('meta[name="robots"]')).toBe('index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1');
  });

  it('updates tags on navigation and removes stale managed tags', () => {
    render(
      <MemoryRouter initialEntries={['/about']}>
        <Nav />
        <RouteHead />
      </MemoryRouter>,
    );
    const before = document.head.querySelectorAll('[data-route-head]').length;
    fireEvent.click(screen.getByRole('button', { name: 'go' }));
    const next = getRoute('/services')!;
    expect(document.title).toBe(pageTitle(next));
    expect(meta('meta[name="description"]')).toBe(next.description);
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(absoluteUrl('/services'));
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(document.head.innerHTML).not.toContain(getRoute('/about')!.description);
    expect(document.head.querySelectorAll('[data-route-head]').length).toBeGreaterThan(0);
    expect(before).toBeGreaterThan(0);
  });

  it('uses the noindex 404 head for unknown paths without a canonical', () => {
    render(
      <MemoryRouter initialEntries={['/nope']}>
        <RouteHead />
      </MemoryRouter>,
    );
    expect(document.title).toBe(pageTitle(NOT_FOUND_ROUTE));
    expect(meta('meta[name="robots"]')).toBe('noindex, follow');
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it.each(['/contact/thank-you', '/contact/error'])('uses the noindex status head for %s', (path) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <RouteHead />
      </MemoryRouter>,
    );
    const route = CONTACT_STATUS_ROUTES.find((r) => r.path === path)!;
    expect(document.title).toBe(pageTitle(route));
    expect(document.title).not.toBe(pageTitle(NOT_FOUND_ROUTE));
    expect(meta('meta[name="robots"]')).toBe('noindex, follow');
    expect(meta('meta[name="description"]')).toBe(route.description);
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });
});
