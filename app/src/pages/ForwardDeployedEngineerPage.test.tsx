import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ForwardDeployedEngineerPage } from './ForwardDeployedEngineerPage';
import { getOffer } from '../content/offers';

const renderPage = () =>
  render(
    <MemoryRouter>
      <ForwardDeployedEngineerPage />
    </MemoryRouter>,
  );

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

describe('ForwardDeployedEngineerPage', () => {
  it('has one h1 of at most 12 words', () => {
    renderPage();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toBe('What is a forward-deployed engineer?');
    expect(words(h1.textContent ?? '')).toBeLessThanOrEqual(12);
  });

  it('has at least 700 words', () => {
    const { container } = renderPage();
    const text = Array.from(container.querySelectorAll('h1, h2, h3, p, li, summary'), (el) => el.textContent).join(' ');
    expect(words(text)).toBeGreaterThanOrEqual(700);
  });

  it('links to the required destinations', () => {
    const { container } = renderPage();
    const hrefs = Array.from(container.querySelectorAll('a'), (a) => a.getAttribute('href'));
    for (const href of [
      '/services',
      '/fde-vs-staff-augmentation',
      '/contact',
      '/ai-agent-development-azure',
      '/azure-migration-modernization',
      '/pricing',
      'https://tech.kingdavidconsulting.com/how-to-hire-a-forward-deployed-engineer',
      'https://tech.kingdavidconsulting.com/forward-deployed-engineer-microsoft-partner-consulting',
    ]) {
      expect(hrefs).toContain(href);
    }
  });

  it('shows the offer path with prices and durations from offers.ts, and the FAQ', () => {
    const { container } = renderPage();
    for (const id of ['diagnostic-sprint', 'production-pilot', 'embedded-engineer'] as const) {
      const offer = getOffer(id);
      expect(container.querySelector('#path')).toHaveTextContent(`${offer.startingPrice} · ${offer.duration}`);
    }
    expect(container.querySelectorAll('details').length).toBeGreaterThanOrEqual(4);
  });
});
