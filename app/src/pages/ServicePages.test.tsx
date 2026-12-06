import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { driversForPath, stagesForPath } from '../content/roadmap';
import { faqsByPath } from '../content/faqs';
import { AIAgentDevelopmentAzurePage } from './AIAgentDevelopmentAzurePage';
import { AzureCostOptimizationPage } from './AzureCostOptimizationPage';
import { AzureMigrationModernizationPage } from './AzureMigrationModernizationPage';
import { DotnetModernizationPage } from './DotnetModernizationPage';
import { ForMinistriesPage } from './ForMinistriesPage';
import { MicrosoftCopilotConsultingPage } from './MicrosoftCopilotConsultingPage';
import ContactPage from './ContactPage';
import { TOPICS } from '../site/contactContract';

const pages = [
  { path: '/azure-migration-modernization', Page: AzureMigrationModernizationPage, topic: 'azure-migration', primary: 'Plan your Azure migration', related: [['Azure cost optimization services', '/azure-cost-optimization'], ['.NET modernization services', '/dotnet-modernization']] },
  { path: '/microsoft-copilot-consulting', Page: MicrosoftCopilotConsultingPage, topic: 'copilot', primary: 'Contact us about Copilot', related: [['Azure AI agent development', '/ai-agent-development-azure']] },
  { path: '/ai-agent-development-azure', Page: AIAgentDevelopmentAzurePage, topic: 'ai-agents', primary: 'Contact us about AI agents', related: [['Microsoft Copilot consulting', '/microsoft-copilot-consulting']] },
  { path: '/dotnet-modernization', Page: DotnetModernizationPage, topic: 'dotnet-modernization', primary: 'Contact us', related: [['Azure migration and modernization', '/azure-migration-modernization']] },
  { path: '/for-ministries', Page: ForMinistriesPage, topic: 'ministries', primary: 'Contact us', related: [] as string[][] },
  { path: '/azure-cost-optimization', Page: AzureCostOptimizationPage, topic: 'cost-optimization', primary: 'Contact us', related: [['Azure migration and modernization', '/azure-migration-modernization']] },
];

describe.each(pages)('service page $path', ({ path, Page, topic, primary, related }) => {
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

  it('has Contact us CTAs linking to /contact?topic=<id>, with no mailto draft or Book a call', () => {
    setup();
    expect(TOPICS.some((t) => t.id === topic)).toBe(true);
    const cta = screen.getAllByRole('link', { name: primary });
    expect(cta.length).toBeGreaterThanOrEqual(1);
    cta.forEach((a) => expect(a).toHaveAttribute('href', `/contact?topic=${topic}`));
    const secondary = screen.getAllByRole('link').filter((a) => a.getAttribute('href') === `/contact?topic=${topic}`);
    expect(secondary.length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('mailto:'))).toHaveLength(0);
    expect(screen.queryByText(/book a call/i)).toBeNull();
  });

  it('links to related services with descriptive anchors', () => {
    setup();
    for (const [name, href] of related) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    }
  });
});

describe('AzureMigrationModernizationPage keyword focus', () => {
  it('uses the migration H1 and a cost-control H2 instead of repeating the cost page keyword', () => {
    render(<MemoryRouter><AzureMigrationModernizationPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: 'Azure migration and modernization that builds a foundation for governance and responsible AI.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Cost control during migration' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Azure cost optimization' })).toBeNull();
  });
});

describe('ContactPage', () => {
  it('renders the hero h1, the contact form and the contact FAQs', () => {
    const { container } = render(<MemoryRouter><ContactPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: /Start a use-case review/ })).toBeInTheDocument();
    expect(container.querySelector('form[action="/api/contact"]')).not.toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open booking page' })).toBeNull();
    expect(container.querySelector('a[href="mailto:inquiries@kingdavidconsulting.com"]')).toBeNull();
    const summaries = [...container.querySelectorAll('details summary')].map((s) => s.textContent);
    expect(summaries).toEqual(faqsByPath['/contact'].map((f) => f.question));
  });
});
