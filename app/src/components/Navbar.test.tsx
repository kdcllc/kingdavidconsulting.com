import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Navbar from './Navbar';

const renderAt = (path: string, scrolled = false) =>
  render(<MemoryRouter initialEntries={[path]}><Navbar scrolled={scrolled} /></MemoryRouter>);

describe('Navbar', () => {
  it('lists the core links and Solutions links with registry hrefs', () => {
    const { container } = renderAt('/');
    const desktop = container.querySelector('.nav-desktop') as HTMLElement;
    const hrefOf = (name: string) => within(desktop).getByRole('link', { name }).getAttribute('href');
    expect(hrefOf('Home')).toBe('/');
    expect(hrefOf('Services')).toBe('/services');
    expect(hrefOf('AI Roadmap')).toBe('/ai-strategy-roadmap');
    expect(hrefOf('About')).toBe('/about');
    expect(hrefOf('Contact')).toBe('/contact');
    expect(hrefOf('Azure Migration & Modernization')).toBe('/azure-migration-modernization');
    expect(hrefOf('Copilot Consulting')).toBe('/microsoft-copilot-consulting');
    expect(hrefOf('AI Agent Development')).toBe('/ai-agent-development-azure');
    expect(hrefOf('.NET Modernization')).toBe('/dotnet-modernization');
    expect(hrefOf('Technology for Ministries')).toBe('/for-ministries');
    expect(hrefOf('Azure Cost Optimization')).toBe('/azure-cost-optimization');
    expect(within(desktop).getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact');
    expect(within(desktop).queryByRole('link', { name: 'Book a call' })).toBeNull();
    const blog = within(desktop).getByRole('link', { name: 'Blog' });
    expect(blog).toHaveAttribute('target', '_blank');
    expect(blog).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('marks the current page with aria-current and toggles the scrolled class', () => {
    const { container } = renderAt('/services', true);
    expect(container.querySelector('nav')).toHaveClass('scrolled');
    const desktop = container.querySelector('.nav-desktop') as HTMLElement;
    expect(within(desktop).getByRole('link', { name: 'Services' })).toHaveAttribute('aria-current', 'page');
    expect(within(desktop).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });

  it('marks Solutions as current on a solution page', () => {
    const { container } = renderAt('/dotnet-modernization');
    const trigger = container.querySelector('.nav-menu-dropdown-trigger') as HTMLElement;
    expect(trigger).toHaveAttribute('aria-current', 'page');
    expect(container.querySelector('.nav-menu-dropdown')).toHaveClass('current');
  });

  it('toggles the desktop Solutions dropdown, closing on Escape and outside pointerdown', () => {
    const { container } = renderAt('/');
    const trigger = container.querySelector('.nav-menu-dropdown-trigger') as HTMLElement;
    const panel = container.querySelector('#solutions-menu') as HTMLElement;
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(panel).toHaveClass('open');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens the mobile menu, locks body scroll, and restores both on close', () => {
    renderAt('/');
    const button = screen.getByRole('button', { name: 'Open navigation menu' });
    fireEvent.click(button);
    expect(document.body.style.overflow).toBe('hidden');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const mobile = document.getElementById('mobile-menu') as HTMLElement;
    const mobileCta = within(mobile).getByRole('link', { name: 'Contact us' });
    expect(mobileCta).toHaveAttribute('href', '/contact');
    expect(mobileCta).toHaveClass('nav-cta--mobile');
    expect(within(mobile).queryByRole('link', { name: 'Book a call' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close navigation menu' }));
    expect(document.body.style.overflow).toBe('');
  });

  it('resets body overflow on unmount', () => {
    const { unmount } = renderAt('/');
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    unmount();
    expect(document.body.style.overflow).toBe('');
  });
});
