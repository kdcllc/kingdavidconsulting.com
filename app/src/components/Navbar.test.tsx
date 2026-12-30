import { fireEvent, render, screen, within } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router-dom';
import { renderToString } from 'react-dom/server';
import Navbar from './Navbar';
import { defined } from '../test/defined';

const renderAt = (path: string, scrolled = false) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Navbar scrolled={scrolled} />
    </MemoryRouter>,
  );

describe('Navbar', () => {
  it('lists the core links and Services dropdown links with registry hrefs', () => {
    const { container } = renderAt('/');
    const desktop = container.querySelector('.nav-desktop') as HTMLElement;
    const hrefOf = (name: string) => within(desktop).getByRole('link', { name }).getAttribute('href');
    expect(hrefOf('What is an FDE?')).toBe('/forward-deployed-engineer');
    expect(hrefOf('Ministries')).toBe('/for-ministries');
    expect(hrefOf('Agent Kit')).toBe('/agent-kit');
    expect(hrefOf('Pricing')).toBe('/pricing');
    expect(hrefOf('Work')).toBe('/work');
    expect(hrefOf('About')).toBe('/about');
    expect(within(desktop).queryByRole('link', { name: 'Home' })).toBeNull();
    expect(within(desktop).queryByRole('link', { name: 'AI Roadmap' })).toBeNull();
    expect(hrefOf('All services')).toBe('/services');
    expect(hrefOf('Azure Migration & Modernization')).toBe('/azure-migration-modernization');
    expect(hrefOf('Copilot Consulting')).toBe('/microsoft-copilot-consulting');
    expect(hrefOf('AI Agent Development')).toBe('/ai-agent-development-azure');
    expect(hrefOf('.NET Modernization')).toBe('/dotnet-modernization');
    expect(hrefOf('Ministries & Nonprofits')).toBe('/for-ministries');
    expect(hrefOf('Azure Cost Optimization')).toBe('/azure-cost-optimization');
    expect(within(desktop).getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact');
    expect(within(desktop).queryByRole('link', { name: 'Book a call' })).toBeNull();
    const blog = within(desktop).getByRole('link', { name: /^Blog/ });
    expect(blog).toHaveAttribute('target', '_blank');
    expect(blog).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('makes All services the first dropdown item, followed by the 6 service pages', () => {
    const { container } = renderAt('/');
    const links = Array.from(container.querySelectorAll<HTMLAnchorElement>('#solutions-menu a'));
    expect(links).toHaveLength(7);
    expect(links[0]).toHaveTextContent('All services');
    expect(links[0]).toHaveAttribute('href', '/services');
  });

  it('emits no image preload for the logo in server markup', () => {
    const html = renderToString(
      <MemoryRouter>
        <Navbar scrolled={false} />
      </MemoryRouter>,
    );
    expect(html).toContain('site-logo-small.png');
    expect(html).not.toContain('rel="preload"');
  });

  it('names the brand link from its visible text and treats its logo as decorative', () => {
    const { container } = renderAt('/');
    const brand = container.querySelector('.nav-brand-link') as HTMLElement;
    expect(brand).toHaveAccessibleName(/^King David Consulting LLC/);
    expect(brand).not.toHaveAttribute('aria-label');
    expect(container.querySelector('img.nav-logo')).toHaveAttribute('alt', '');
  });

  it('shows the forward-deployed brand subtitle', () => {
    renderAt('/');
    expect(screen.getByText('Forward-deployed engineers on your projects')).toHaveClass('nav-brand-subtitle');
  });

  it('keeps Blog as the last item in the desktop and mobile lists', () => {
    const { container } = renderAt('/');
    for (const selector of ['.nav-menu', '.mobile-menu-links']) {
      const items = container.querySelectorAll(`${selector} > li`);
      expect(items[items.length - 1]).toHaveTextContent(/^Blog/);
    }
  });

  it('marks the current page with aria-current and toggles the scrolled class', () => {
    const { container } = renderAt('/pricing', true);
    expect(container.querySelector('nav')).toHaveClass('scrolled');
    const desktop = container.querySelector('.nav-desktop') as HTMLElement;
    expect(within(desktop).getByRole('link', { name: 'Pricing' })).toHaveAttribute('aria-current', 'page');
    expect(within(desktop).getByRole('link', { name: 'Work' })).not.toHaveAttribute('aria-current');
  });

  it('lists Agent Kit before Pricing and marks it current on /agent-kit, on desktop and mobile', () => {
    const { container } = renderAt('/agent-kit');
    for (const selector of ['.nav-menu', '.mobile-menu-links']) {
      const list = container.querySelector(selector) as HTMLElement;
      const labels = Array.from(list.querySelectorAll(':scope > li'), (li) => li.textContent);
      expect(labels.indexOf('Agent Kit')).toBe(labels.indexOf('Pricing') - 1);
      const link = list.querySelector('a[href="/agent-kit"]');
      expect(link).toHaveTextContent('Agent Kit');
      expect(link).toHaveAttribute('aria-current', 'page');
    }
  });

  it('marks the Services trigger and All services as current on /services', () => {
    const { container } = renderAt('/services');
    const desktop = container.querySelector('.nav-desktop') as HTMLElement;
    expect(container.querySelector('.nav-menu-dropdown-trigger')).toHaveAttribute('aria-current', 'true');
    expect(container.querySelector('.mobile-menu-section-trigger')).toHaveAttribute('aria-current', 'true');
    expect(within(desktop).getByRole('link', { name: 'All services' })).toHaveAttribute('aria-current', 'page');
  });

  it('marks Services as current on a solution page', () => {
    const { container } = renderAt('/dotnet-modernization');
    const trigger = container.querySelector('.nav-menu-dropdown-trigger') as HTMLElement;
    expect(trigger).toHaveAttribute('aria-current', 'true');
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

  it('Escape closes the dropdown and returns focus to the trigger when focus was in the panel', () => {
    const { container } = renderAt('/');
    const trigger = container.querySelector('.nav-menu-dropdown-trigger') as HTMLElement;
    fireEvent.click(trigger);
    const first = container.querySelector('#solutions-menu a') as HTMLElement;
    first.focus();
    fireEvent.keyDown(first, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it('closes the dropdown when focus leaves it (Tab out)', () => {
    const { container } = renderAt('/');
    const trigger = container.querySelector('.nav-menu-dropdown-trigger') as HTMLElement;
    fireEvent.click(trigger);
    const outside = container.querySelector('.nav-cta') as HTMLElement;
    fireEvent.blur(trigger, { relatedTarget: outside });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the dropdown open when focus moves within it', () => {
    const { container } = renderAt('/');
    const trigger = container.querySelector('.nav-menu-dropdown-trigger') as HTMLElement;
    fireEvent.click(trigger);
    const first = container.querySelector('#solutions-menu a') as HTMLElement;
    fireEvent.blur(trigger, { relatedTarget: first });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('ArrowDown on the closed trigger opens the panel and focuses the first link; arrows move between links', () => {
    const { container } = renderAt('/');
    const trigger = container.querySelector('.nav-menu-dropdown-trigger') as HTMLElement;
    const panel = container.querySelector('#solutions-menu') as HTMLElement;
    const links = Array.from(panel.querySelectorAll('a'));
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(panel).toHaveClass('open');
    expect(links[0]).toHaveFocus();
    fireEvent.keyDown(defined(links[0]), { key: 'ArrowDown' });
    expect(links[1]).toHaveFocus();
    fireEvent.keyDown(defined(links[1]), { key: 'ArrowUp' });
    expect(links[0]).toHaveFocus();
    expect(panel.getAttribute('role')).toBeNull();
  });

  it('closes the dropdown and mobile menu when the route changes', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <Navbar scrolled={false} />
        <Link to="/about" data-testid="go">
          go
        </Link>
      </MemoryRouter>,
    );
    const trigger = container.querySelector('.nav-menu-dropdown-trigger') as HTMLElement;
    const button = screen.getByRole('button', { name: 'Open navigation menu' });
    fireEvent.click(trigger);
    fireEvent.click(button);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByTestId('go'));
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the mobile menu when focus leaves the nav', () => {
    const { container } = renderAt('/');
    const button = screen.getByRole('button', { name: 'Open navigation menu' });
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.blur(button, { relatedTarget: document.body });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('#mobile-menu')).not.toHaveClass('open');
  });

  it('announces that the Blog links open in a new tab', () => {
    renderAt('/');
    const blogs = screen.getAllByRole('link', { name: /Blog/ });
    expect(blogs.length).toBe(2);
    blogs.forEach((blog) => expect(blog).toHaveAccessibleName(/opens in a new tab/));
  });
});
