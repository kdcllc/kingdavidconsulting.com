import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { driversForPath, stagesForPath } from '../content/roadmap';
import { faqsByPath } from '../content/faqs';
import { contactDrafts } from '../utils/contactDrafts';
import { AIAgentDevelopmentAzurePage } from './AIAgentDevelopmentAzurePage';
import { AzureCostOptimizationPage } from './AzureCostOptimizationPage';
import { AzureMigrationModernizationPage } from './AzureMigrationModernizationPage';
import { DotnetModernizationPage } from './DotnetModernizationPage';
import { ForMinistriesPage } from './ForMinistriesPage';
import { MicrosoftCopilotConsultingPage } from './MicrosoftCopilotConsultingPage';
import ContactPage from './ContactPage';

const pages = [
  { path: '/azure-migration-modernization', Page: AzureMigrationModernizationPage },
  { path: '/microsoft-copilot-consulting', Page: MicrosoftCopilotConsultingPage },
  { path: '/ai-agent-development-azure', Page: AIAgentDevelopmentAzurePage },
  { path: '/dotnet-modernization', Page: DotnetModernizationPage },
  { path: '/for-ministries', Page: ForMinistriesPage },
  { path: '/azure-cost-optimization', Page: AzureCostOptimizationPage },
];

describe.each(pages)('service page $path', ({ path, Page }) => {
  const setup = () => render(<MemoryRouter><Page /></MemoryRouter>);

  it('renders a single h1 and multiple h2 sections', () => {
    setup();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(3);
  });

  it('shows roadmap stage and driver tags from the roadmap content', () => {
    setup();
    const fit = screen.getByLabelText('Where this service fits on the AI strategy roadmap');
    const tags = within(fit).getAllByRole('listitem').map((li) => li.textContent);
    expect(tags).toEqual([...stagesForPath(path).map((s) => s.name), ...driversForPath(path).map((d) => d.name)]);
    expect(within(fit).getByRole('link')).toHaveAttribute('href', '/ai-strategy-roadmap');
  });

  it('renders every FAQ for the path from content/faqs', () => {
    const { container } = setup();
    const summaries = [...container.querySelectorAll('details summary')].map((s) => s.textContent);
    expect(summaries).toEqual(faqsByPath[path].map((f) => f.question));
  });

  it('has Book a call CTAs linking to /contact and a mailto draft link', () => {
    setup();
    const book = screen.getAllByRole('link', { name: 'Book a call' });
    expect(book.length).toBeGreaterThanOrEqual(1);
    book.forEach((a) => expect(a).toHaveAttribute('href', '/contact'));
    const mailtos = screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('mailto:inquiries@kingdavidconsulting.com?subject='));
    expect(mailtos.length).toBeGreaterThanOrEqual(1);
  });
});

describe('ForMinistriesPage draft link', () => {
  it('uses the ministries mailto draft for the stewardship review action', () => {
    render(<MemoryRouter><ForMinistriesPage /></MemoryRouter>);
    const links = screen.getAllByRole('link', { name: 'Schedule a Stewardship Technology Review' });
    expect(links.length).toBe(2);
    links.forEach((a) => expect(a).toHaveAttribute('href', contactDrafts.ministries));
  });
});

describe('ContactPage', () => {
  it('renders the hero h1, the booking block and the contact FAQs', () => {
    const { container } = render(<MemoryRouter><ContactPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: /Start a use-case review/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open booking page' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'inquiries@kingdavidconsulting.com' })).toHaveAttribute('href', 'mailto:inquiries@kingdavidconsulting.com');
    const summaries = [...container.querySelectorAll('details summary')].map((s) => s.textContent);
    expect(summaries).toEqual(faqsByPath['/contact'].map((f) => f.question));
  });
});
