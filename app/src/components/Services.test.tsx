import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { siteRoutes } from '../site/routes';
import { renderSitemapXml } from '../site/sitemap';
import Services from './Services';
import { defined } from '../test/defined';

const solutionPaths = [
  '/azure-migration-modernization',
  '/microsoft-copilot-consulting',
  '/ai-agent-development-azure',
  '/dotnet-modernization',
  '/for-ministries',
  '/azure-cost-optimization',
];

const sitemap = renderSitemapXml(siteRoutes, '2026-01-01');

describe('Services solution discoverability', () => {
  it('renders each canonical solution link and publishes it in the generated sitemap', () => {
    render(
      <MemoryRouter>
        <Services />
      </MemoryRouter>,
    );

    const solutionLinks = screen.getAllByRole('link', { name: /explore service/i });
    expect(solutionLinks.map((link) => link.getAttribute('href'))).toEqual(solutionPaths);

    for (const path of solutionPaths) {
      expect(sitemap).toContain(`<loc>https://kingdavidconsulting.com${path}</loc>`);
    }
  });
});

describe('Services entry offers', () => {
  it('names the entry offer for each service', () => {
    render(
      <MemoryRouter>
        <Services />
      </MemoryRouter>,
    );
    const expected = [
      'Diagnostic Sprint',
      'Copilot Readiness Review',
      'Production Pilot',
      'Diagnostic Sprint',
      'Diagnostic Sprint',
      'Azure Cost Review',
    ];
    const cards = screen.getAllByRole('link', { name: /explore service/i });
    cards.forEach((card, i) => {
      expect(card.textContent).toContain(`Start with: ${expected[i]}`);
    });
    expect(defined(cards[4]).textContent).toContain('20% off every engagement');
    expect(document.body.textContent).not.toMatch(/driver|stage/i);
  });
});
