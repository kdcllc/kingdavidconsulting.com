import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { siteRoutes } from '../site/routes';
import { renderSitemapXml } from '../site/sitemap';
import Services from './Services';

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
    render(<MemoryRouter><Services /></MemoryRouter>);

    const solutionLinks = screen.getAllByRole('link', { name: /explore service/i });
    expect(solutionLinks.map((link) => link.getAttribute('href'))).toEqual(solutionPaths);

    for (const path of solutionPaths) {
      expect(sitemap).toContain(`<loc>https://kingdavidconsulting.com${path}</loc>`);
    }
  });
});