import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CONTACT_EMAIL } from '../site/contact';
import Footer from './Footer';

const renderFooter = () => render(<MemoryRouter><Footer /></MemoryRouter>);

describe('Footer', () => {
  it('renders the brand heading, logo and copyright', () => {
    renderFooter();
    expect(screen.getByRole('heading', { level: 2, name: 'King David Consulting LLC' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'King David Consulting LLC' })).toHaveAttribute('src', '/images/logos/site-logo-small.png');
    expect(screen.getByText(/All rights reserved/)).toBeInTheDocument();
  });

  it('exposes footer navigation with correct hrefs', () => {
    renderFooter();
    const nav = screen.getByRole('navigation', { name: 'Footer' });
    const href = (name: string) => within(nav).getByRole('link', { name }).getAttribute('href');
    expect(href('AI Strategy Roadmap')).toBe('/ai-strategy-roadmap');
    expect(href('Clients')).toBe('/clients');
    expect(href('Contact')).toBe('/contact');
    expect(href('llms.txt')).toBe('/llms.txt');
    expect(href('Sitemap')).toBe('/sitemap.xml');
  });

  it('shows the contact email as a mailto link', () => {
    renderFooter();
    expect(screen.getByRole('link', { name: CONTACT_EMAIL })).toHaveAttribute('href', `mailto:${CONTACT_EMAIL}`);
  });
});
