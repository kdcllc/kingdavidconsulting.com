import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Footer from './Footer';

const renderFooter = () => render(<MemoryRouter><Footer /></MemoryRouter>);

describe('Footer', () => {
  it('renders the brand heading, logo and copyright', () => {
    renderFooter();
    expect(screen.getByRole('heading', { level: 2, name: 'King David Consulting LLC' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'King David Consulting LLC' })).toHaveAttribute('src', '/images/logos/site-logo-small.png');
    expect(screen.getByText(/All rights reserved/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'King David Consulting LLC' })).toHaveAttribute('width', '70');
    expect(screen.getByRole('img', { name: 'King David Consulting LLC' })).toHaveAttribute('height', '46');
  });

  it('exposes footer navigation with correct hrefs', () => {
    renderFooter();
    const nav = screen.getByRole('navigation', { name: 'Footer' });
    const href = (name: string) => within(nav).getByRole('link', { name }).getAttribute('href');
    expect(href('AI Strategy Roadmap')).toBe('/ai-strategy-roadmap');
    expect(href('Approach patterns')).toBe('/case-studies');
    expect(href('How we deliver')).toBe('/projects');
    expect(href('Clients')).toBe('/clients');
    expect(href('Contact')).toBe('/contact');
    expect(href('llms.txt')).toBe('/llms.txt');
    expect(href('Sitemap')).toBe('/sitemap.xml');
  });

  it('publishes no email address', () => {
    const { container } = renderFooter();
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(container.textContent).not.toMatch(/inquiries@/);
  });
});
