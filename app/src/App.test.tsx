import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import App from './App';
import { CONTACT_STATUS_ROUTES, siteRoutes } from './site/routes';
import { faqsByPath } from './content/faqs';
import appSource from './App.tsx?raw';

const canonicalPageSourceLoaders = import.meta.glob<{ default: string }>('./pages/*.tsx', {
  query: '?raw',
});
const northCarolinaIdentifier = /\b(?:north[ _-]?carolina|charlotte|raleigh|durham|greensboro|winston-salem|fayetteville|cary|wilmington|high point|concord|asheville|gastonia|jacksonville|chapel hill|huntersville|apex|burlington|kannapolis|rocky mount|wake forest)\b/i;
const readCanonicalPageSources = async () => ({
  './App.tsx': appSource.replace('/azure-consulting-north-carolina', ''),
  ...Object.fromEntries(
    await Promise.all(
      Object.entries(canonicalPageSourceLoaders).map(async ([filePath, loadSource]) => [
        filePath,
        (await loadSource()).default,
      ]),
    ),
  ),
});

const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
};

describe('App routes', () => {
  it('redirects the legacy Azure URL to the generic migration and modernization route', async () => {
    render(
      <MemoryRouter initialEntries={['/azure-consulting-north-carolina']}>
        <App />
        <LocationProbe />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent('/azure-migration-modernization');
    });
  });

  it('does not retain North Carolina identifiers in canonical page source modules', async () => {
    const canonicalPageSources = await readCanonicalPageSources();

    for (const [filePath, rawSource] of Object.entries(canonicalPageSources)) {
      expect(filePath).not.toMatch(northCarolinaIdentifier);
      expect(rawSource).not.toMatch(northCarolinaIdentifier);
    }
  });

  const renderAt = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );

  it('declares routes that match the siteRoutes path set', () => {
    const declared = [...appSource.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]);
    const paths = declared.filter((p) => p !== '*' && p !== '/azure-consulting-north-carolina').sort();
    const statusPaths = CONTACT_STATUS_ROUTES.map((r) => r.path);
    expect(paths).toEqual([...siteRoutes.map((r) => r.path), ...statusPaths].sort());
    expect(declared).toContain('*');
  });

  it('renders Page not found for unknown paths', () => {
    renderAt('/no-such-page');
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    for (const link of screen.getAllByRole('link', { name: 'Contact us' })) expect(link).toHaveAttribute('href', '/contact');
  });

  it('renders the contact status pages at /contact/thank-you and /contact/error', () => {
    const { unmount } = renderAt('/contact/thank-you');
    expect(screen.getByRole('heading', { level: 1, name: 'Message sent' })).toBeInTheDocument();
    unmount();
    renderAt('/contact/error');
    expect(screen.getByRole('heading', { level: 1, name: 'Something went wrong' })).toBeInTheDocument();
  });

  it('renders the roadmap page h1 at /ai-strategy-roadmap', () => {
    renderAt('/ai-strategy-roadmap');
    expect(screen.getByRole('heading', { level: 1, name: /five-stage AI strategy roadmap/i })).toBeInTheDocument();
  });

  it.each([['/'], ['/services']])('shows visible FAQ questions at %s', (path) => {
    renderAt(path);
    for (const faq of faqsByPath[path]) {
      expect(screen.getByText(faq.question)).toBeInTheDocument();
    }
  });

  it('shows AI Roadmap and Contact us in the Navbar', () => {
    const { container } = renderAt('/about');
    const navbar = within(container.querySelector('nav.navbar') as HTMLElement);
    expect(navbar.getAllByRole('link', { name: 'AI Roadmap' })[0]).toHaveAttribute('href', '/ai-strategy-roadmap');
    expect(navbar.getAllByRole('link', { name: 'Contact us' })[0]).toHaveAttribute('href', '/contact');
  });

  it('makes the closed mobile menu inert and restores it when opened', () => {
    const { container } = renderAt('/about');
    const menu = container.querySelector('#mobile-menu') as HTMLElement;
    expect(menu).toHaveAttribute('inert');
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    expect(menu).not.toHaveAttribute('inert');
  });

  it('closes the mobile menu on Escape and returns focus to the menu button', () => {
    const { container } = renderAt('/about');
    const menu = container.querySelector('#mobile-menu') as HTMLElement;
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    expect(menu).not.toHaveAttribute('inert');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(menu).toHaveAttribute('inert');
    const button = container.querySelector('.mobile-menu-button') as HTMLElement;
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(button);
  });

  it('closes the mobile menu when a menu link is clicked', () => {
    const { container } = renderAt('/about');
    const menu = container.querySelector('#mobile-menu') as HTMLElement;
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    fireEvent.click(within(menu).getByRole('link', { name: 'Services' }));
    expect(menu).toHaveAttribute('inert');
  });

  it('keeps the collapsed mobile Solutions sub-list inert until expanded', () => {
    const { container } = renderAt('/about');
    const submenu = container.querySelector('#mobile-solutions-menu') as HTMLElement;
    expect(submenu).toHaveAttribute('inert');
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    fireEvent.click(within(container.querySelector('#mobile-menu') as HTMLElement).getByRole('button', { name: 'Solutions' }));
    expect(submenu).not.toHaveAttribute('inert');
  });
});
