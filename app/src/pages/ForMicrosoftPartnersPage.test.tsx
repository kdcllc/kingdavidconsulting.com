import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ForMicrosoftPartnersPage } from './ForMicrosoftPartnersPage';
import { isTopicId } from '../site/contactContract';

const renderPage = () =>
  render(
    <MemoryRouter>
      <ForMicrosoftPartnersPage />
    </MemoryRouter>,
  );

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

describe('ForMicrosoftPartnersPage', () => {
  it('has one h1 of at most 12 words', () => {
    renderPage();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toBe('Embedded engineers for Microsoft partners');
    expect(words(h1.textContent ?? '')).toBeLessThanOrEqual(12);
  });

  it('has at least 500 words', () => {
    const { container } = renderPage();
    const text = Array.from(container.querySelectorAll('h1, h2, h3, p, li, summary'), (el) => el.textContent).join(' ');
    expect(words(text)).toBeGreaterThanOrEqual(500);
  });

  it('links to the required destinations', () => {
    const { container } = renderPage();
    const hrefs = Array.from(container.querySelectorAll('a'), (a) => a.getAttribute('href'));
    for (const href of [
      '/forward-deployed-engineer',
      '/pricing',
      '/contact?topic=other',
      '/azure-migration-modernization',
      '/microsoft-copilot-consulting',
      '/ai-agent-development-azure',
      '/dotnet-modernization',
      '/for-ministries',
      '/azure-cost-optimization',
      'https://tech.kingdavidconsulting.com/forward-deployed-engineer-microsoft-partner-consulting',
    ]) {
      expect(hrefs).toContain(href);
    }
  });

  it('covers white-label and corp-to-corp work and has an FAQ', () => {
    const { container } = renderPage();
    expect(container).toHaveTextContent('White-label');
    expect(container).toHaveTextContent('Corp-to-corp');
    expect(container.querySelectorAll('details').length).toBeGreaterThanOrEqual(4);
    expect(isTopicId('other')).toBe(true);
  });
});
