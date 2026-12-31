import { fireEvent, render, screen } from '@testing-library/react';
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ContactForm from '../components/ContactForm';
import { PRIVACY_SECTIONS, PRIVACY_UPDATED } from '../content/privacy';
import { PrivacyPage } from './PrivacyPage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <PrivacyPage />
    </MemoryRouter>,
  );

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('PrivacyPage', () => {
  it.each(['Use the contact form', 'contact form'])('preselects "Privacy request" after following the "%s" link', (name) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    window.history.replaceState(null, '', '/privacy');
    render(
      <BrowserRouter>
        <Routes>
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/contact" element={<ContactForm />} />
        </Routes>
      </BrowserRouter>,
    );
    const [link] = screen.getAllByRole('link', { name });
    fireEvent.click(link!);
    expect(screen.getByRole('combobox', { name: 'Topic' })).toHaveDisplayValue('Privacy request');
  });

  it('has one h1, the update date and every section heading as h2', () => {
    const { container } = renderPage();
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Privacy Notice']);
    expect(container.querySelector('time')?.textContent).toBe(PRIVACY_UPDATED);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(PRIVACY_SECTIONS.map((s) => s.heading));
  });

  it('states 24-month retention, links to the contact form and has no mailto link', () => {
    const { container } = renderPage();
    expect(container.textContent).toContain('24 months');
    expect(screen.getByRole('link', { name: 'Use the contact form' })).toHaveAttribute('href', '/contact?topic=privacy');
    expect(container.querySelectorAll('a[href^="mailto:"]')).toHaveLength(0);
  });

  it('links each inline mention of the contact form to the privacy topic', () => {
    renderPage();
    const inline = screen.getAllByRole('link', { name: 'contact form' });
    expect(inline).toHaveLength(2);
    for (const link of inline) expect(link).toHaveAttribute('href', '/contact?topic=privacy');
    expect(screen.getByText(/For any privacy question, use the/).textContent).toBe('For any privacy question, use the contact form.');
  });
});

describe('PrivacyPage website analytics', () => {
  it('renders the section heading and the DB-IP attribution', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 2, name: 'Website analytics' })).toBeInTheDocument();
    expect(screen.getByText('IP geolocation by DB-IP (https://db-ip.com), licensed under CC BY 4.0.')).toBeInTheDocument();
  });
});
