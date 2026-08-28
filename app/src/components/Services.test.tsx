import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import sitemap from '../../public/sitemap.xml?raw';
import Services from './Services';

const solutionPaths = [
  '/azure-migration-modernization',
  '/microsoft-copilot-consulting',
  '/ai-agent-development-azure',
  '/dotnet-modernization',
  '/for-ministries',
  '/azure-cost-optimization',
];

describe('Services solution discoverability', () => {
  it('renders each canonical solution link and publishes it in the static sitemap', () => {
    render(<MemoryRouter><Services /></MemoryRouter>);

    const solutionLinks = screen.getAllByRole('link', { name: /explore service/i });
    expect(solutionLinks.map((link) => link.getAttribute('href'))).toEqual(solutionPaths);

    for (const path of solutionPaths) {
      expect(sitemap).toContain(`<loc>https://kingdavidconsulting.com${path}</loc>`);
    }
  });
});