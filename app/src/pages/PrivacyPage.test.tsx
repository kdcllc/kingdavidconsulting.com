import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PRIVACY_SECTIONS, PRIVACY_UPDATED } from '../content/privacy';
import { PrivacyPage } from './PrivacyPage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <PrivacyPage />
    </MemoryRouter>,
  );

describe('PrivacyPage', () => {
  it('has one h1, the update date and every section heading as h2', () => {
    const { container } = renderPage();
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Privacy Notice']);
    expect(container.querySelector('time')?.textContent).toBe(PRIVACY_UPDATED);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(PRIVACY_SECTIONS.map((s) => s.heading));
  });

  it('states 24-month retention, links to the contact form and has no mailto link', () => {
    const { container } = renderPage();
    expect(container.textContent).toContain('24 months');
    expect(screen.getByRole('link', { name: 'Use the contact form' })).toHaveAttribute('href', '/contact');
    expect(container.querySelectorAll('a[href^="mailto:"]')).toHaveLength(0);
  });

  it('links each inline mention of the contact form to /contact', () => {
    renderPage();
    const inline = screen.getAllByRole('link', { name: 'contact form' });
    expect(inline).toHaveLength(2);
    for (const link of inline) expect(link).toHaveAttribute('href', '/contact');
    expect(screen.getByText(/For any privacy question, use the/).textContent).toBe('For any privacy question, use the contact form.');
  });
});
