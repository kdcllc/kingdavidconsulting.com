import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SampleDeliverablesPage } from './SampleDeliverablesPage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <SampleDeliverablesPage />
    </MemoryRouter>,
  );

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

describe('SampleDeliverablesPage', () => {
  it('has one h1 of at most 12 words', () => {
    renderPage();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toBe('Sample deliverables you can copy and use');
    expect(words(h1.textContent ?? '')).toBeLessThanOrEqual(12);
  });

  it('has at least 600 words', () => {
    const { container } = renderPage();
    const text = Array.from(container.querySelectorAll('h1, h2, h3, p, li, summary'), (el) => el.textContent).join(' ');
    expect(words(text)).toBeGreaterThanOrEqual(600);
  });

  it('links to the required destinations', () => {
    const { container } = renderPage();
    const hrefs = Array.from(container.querySelectorAll('a'), (a) => a.getAttribute('href'));
    for (const href of ['/azure-cost-optimization', '/azure-migration-modernization', '/ai-agent-development-azure', '/contact']) {
      expect(hrefs).toContain(href);
    }
  });

  it.each(['cost-review', 'migration-readiness', 'ai-go-no-go'])('has the #%s template with a label, headings and lists', (id) => {
    const { container } = renderPage();
    const section = container.querySelector(`#${id}`);
    expect(section).toHaveTextContent('template — no client data');
    expect(section?.querySelectorAll('h3').length).toBeGreaterThanOrEqual(3);
    expect(section?.querySelectorAll('li').length).toBeGreaterThanOrEqual(6);
  });
});
