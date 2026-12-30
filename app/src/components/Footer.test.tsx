import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { renderToString } from 'react-dom/server';
import Footer from './Footer';
import { POSTAL_ADDRESS } from '../content/company';
import { POSITIONING_LINE } from '../content/stack';

const renderFooter = () =>
  render(
    <MemoryRouter>
      <Footer />
    </MemoryRouter>,
  );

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
    expect(href('Services')).toBe('/services');
    expect(href('Agent Kit')).toBe('/agent-kit');
    expect(href('Privacy')).toBe('/privacy');
    expect(href('Pricing')).toBe('/pricing');
    expect(href('Work')).toBe('/work');
    expect(href('Ministries & Nonprofits')).toBe('/for-ministries');
    expect(href('AI strategy roadmap')).toBe('/ai-strategy-roadmap');
    expect(href('About')).toBe('/about');
    expect(href('Contact')).toBe('/contact');
    expect(href('llms.txt')).toBe('/llms.txt');
    expect(href('Sitemap')).toBe('/sitemap.xml');
    expect(href('What is an FDE?')).toBe('/forward-deployed-engineer');
    expect(href('FDE vs staff augmentation')).toBe('/fde-vs-staff-augmentation');
    expect(href('Sample deliverables')).toBe('/sample-deliverables');
    expect(href('For Microsoft partners')).toBe('/for-microsoft-partners');
  });

  it('does not link to the removed case-studies, projects or clients routes', () => {
    renderFooter();
    const nav = screen.getByRole('navigation', { name: 'Footer' });
    const hrefs = within(nav)
      .getAllByRole('link')
      .map((a) => a.getAttribute('href'));
    for (const old of ['/case-studies', '/projects', '/clients']) expect(hrefs).not.toContain(old);
  });

  it('states the embedded-engineering positioning with no readiness-stage wording', () => {
    const { container } = renderFooter();
    const tagline = container.querySelector('.footer-brand p') as HTMLElement;
    expect(tagline.textContent).toBe(POSITIONING_LINE);
    expect(tagline.textContent).not.toMatch(/readiness|value driver/i);
  });

  it('shows the postal address beside the copyright line', () => {
    const { container } = renderFooter();
    const bottom = container.querySelector('.footer-bottom') as HTMLElement;
    expect(bottom).toHaveTextContent('All rights reserved.');
    expect(bottom).toHaveTextContent(POSTAL_ADDRESS);
  });

  it('emits no image preload for the logo in server markup', () => {
    const html = renderToString(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );
    expect(html).toContain('site-logo-small.png');
    expect(html).not.toContain('rel="preload"');
  });

  it('publishes no email address', () => {
    const { container } = renderFooter();
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(container.textContent).not.toMatch(/inquiries@/);
  });
});
