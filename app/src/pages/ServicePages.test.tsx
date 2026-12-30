import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { faqsByPath } from '../content/faqs';
import { AIAgentDevelopmentAzurePage } from './AIAgentDevelopmentAzurePage';
import { AzureCostOptimizationPage } from './AzureCostOptimizationPage';
import { AzureMigrationModernizationPage } from './AzureMigrationModernizationPage';
import { DotnetModernizationPage } from './DotnetModernizationPage';
import { ForMinistriesPage } from './ForMinistriesPage';
import { MicrosoftCopilotConsultingPage } from './MicrosoftCopilotConsultingPage';
import ContactPage from './ContactPage';
import { TOPICS } from '../site/contactContract';
import { defined } from '../test/defined';

const pages = [
  {
    path: '/azure-migration-modernization',
    Page: AzureMigrationModernizationPage,
    topic: 'azure-migration',
    related: [
      ['Azure cost optimization services', '/azure-cost-optimization'],
      ['.NET modernization services', '/dotnet-modernization'],
    ],
  },
  {
    path: '/microsoft-copilot-consulting',
    Page: MicrosoftCopilotConsultingPage,
    topic: 'copilot',
    related: [['Azure AI agent development', '/ai-agent-development-azure']],
  },
  {
    path: '/ai-agent-development-azure',
    Page: AIAgentDevelopmentAzurePage,
    topic: 'ai-agents',
    related: [['Microsoft Copilot consulting', '/microsoft-copilot-consulting']],
  },
  {
    path: '/dotnet-modernization',
    Page: DotnetModernizationPage,
    topic: 'dotnet-modernization',
    related: [['Azure migration and modernization', '/azure-migration-modernization']],
  },
  {
    path: '/for-ministries',
    Page: ForMinistriesPage,
    topic: 'ministries',
    related: [
      ['Microsoft Copilot consulting', '/microsoft-copilot-consulting'],
      ['Azure cost optimization', '/azure-cost-optimization'],
    ],
  },
  {
    path: '/azure-cost-optimization',
    Page: AzureCostOptimizationPage,
    topic: 'cost-optimization',
    related: [['Azure migration and modernization', '/azure-migration-modernization']],
  },
];

describe.each(pages)('service page $path', ({ path, Page, topic, related }) => {
  const setup = () =>
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );

  it('renders a single h1 and multiple h2 sections', () => {
    setup();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(3);
  });

  it('renders every FAQ for the path from content/faqs', () => {
    const { container } = setup();
    const summaries = [...container.querySelectorAll('details summary')].map((s) => s.textContent);
    expect(summaries).toEqual(defined(faqsByPath[path]).map((f) => f.question));
  });

  it('has a primary CTA and at least two links to /contact?topic=<id>, with no mailto draft', () => {
    setup();
    expect(TOPICS.some((t) => t.id === topic)).toBe(true);
    const topicLinks = screen.getAllByRole('link').filter((a) => a.getAttribute('href') === `/contact?topic=${topic}`);
    expect(topicLinks.length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('mailto:'))).toHaveLength(0);
  });

  it('has one labeled process section with the service and sample links', () => {
    const { container } = setup();
    const h2s = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(h2s.filter((t) => /engagement (\w+ )?runs/i.test(t ?? ''))).toEqual(['How a typical engagement runs']);
    expect(screen.getByText('Typical timeline; your engagement is scoped to your systems.')).toBeInTheDocument();
    expect(container.querySelector('a[href="/services"]')).not.toBeNull();
    expect(container.querySelector('a[href^="/sample-deliverables#"]')).not.toBeNull();
  });

  it('links to related services', () => {
    setup();
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    for (const [, href] of related) expect(hrefs).toContain(href);
  });
});

describe('ContactPage', () => {
  it('renders the hero h1, the contact form and the contact FAQs', () => {
    const { container } = render(
      <MemoryRouter>
        <ContactPage />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).textContent).not.toBe(
      screen.getByRole('heading', { level: 2, name: 'Tell us about your project.' }).textContent,
    );
    expect(container.querySelector('form[action="/api/contact"]')).not.toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open booking page' })).toBeNull();
    expect(container.querySelector('a[href="mailto:inquiries@kingdavidconsulting.com"]')).toBeNull();
    const summaries = [...container.querySelectorAll('details summary')].map((s) => s.textContent);
    expect(summaries).toEqual(defined(faqsByPath['/contact']).map((f) => f.question));
  });
});
