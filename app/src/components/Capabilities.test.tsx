import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Capabilities from './Capabilities';
import { defined } from '../test/defined';

const setup = () =>
  render(
    <MemoryRouter>
      <Capabilities />
    </MemoryRouter>,
  );

type Expected = {
  id: string;
  service: string;
  summary: string;
  deliverables: string[];
  href: string;
  linkLabel: string;
  repos: { name: string; url: string; summary: string }[];
};

const org = 'https://github.com/kdcllc';
const expected: Expected[] = [
  {
    id: 'dotnet',
    service: '.NET application engineering',
    summary:
      'An embedded engineer joins your team to modernize .NET Framework applications onto modern .NET and Azure, one service at a time, while the business keeps running.',
    deliverables: [
      'An upgrade plan ranked by risk and value, agreed with your team',
      'Modernized services shipped through your own pipelines, with tests',
      'Runbooks and architecture decision records your engineers can maintain',
    ],
    href: '/dotnet-modernization',
    linkLabel: 'See .NET modernization',
    repos: [
      {
        name: 'CronScheduler.AspNetCore',
        url: `${org}/CronScheduler.AspNetCore`,
        summary: 'Cron job scheduling for ASP.NET Core and .NET hosted services.',
      },
      { name: 'Bet.AspNetCore', url: `${org}/Bet.AspNetCore`, summary: 'ASP.NET Core extensions, including hosting ML.NET models.' },
    ],
  },
  {
    id: 'azure',
    service: 'Azure platform, migration and security',
    summary:
      'We work in your Azure tenant to move workloads, set up the platform underneath them and lock down access, with infrastructure as code your team keeps.',
    deliverables: [
      'Terraform or Bicep for every resource we create',
      'Identity, secrets and access set up with least privilege',
      'Cost and reliability checks built into your deployment pipeline',
    ],
    href: '/azure-migration-modernization',
    linkLabel: 'See Azure migration and modernization',
    repos: [
      {
        name: 'NetCore.HashiCorp.Vault',
        url: `${org}/NetCore.HashiCorp.Vault`,
        summary: 'Securing .NET apps on Kubernetes with HashiCorp Vault.',
      },
      {
        name: 'Moedim.ACA.Sessions',
        url: `${org}/Moedim.ACA.Sessions`,
        summary: 'A library for dynamic sessions in Azure Container Apps.',
      },
    ],
  },
  {
    id: 'ai',
    service: 'AI agents and automation',
    summary:
      'We build AI agents and automations inside your systems, connected to your data and tools, with evaluation tests that show whether they work before they reach your users.',
    deliverables: [
      'A working agent in your environment early, improved in reviewable increments',
      'Evaluation gates and guardrails your team can run and extend',
      "Model and framework choices that fit your architecture, not a vendor's",
    ],
    href: '/ai-agent-development-azure',
    linkLabel: 'See AI agent development on Azure',
    repos: [
      {
        name: 'SemanticKernel-MultiAgent-Copilot-Integration',
        url: `${org}/SemanticKernel-MultiAgent-Copilot-Integration`,
        summary: 'Multi-agent group chats on Semantic Kernel.',
      },
      {
        name: 'sk-mcp-playwright',
        url: `${org}/sk-mcp-playwright`,
        summary: 'Model Context Protocol tools with Semantic Kernel and Playwright.',
      },
    ],
  },
  {
    id: 'web',
    service: 'Web apps and digital publishing',
    summary:
      'We build and run web apps, APIs and publishing systems, from streaming and content sites to ebooks, on platforms your team can maintain.',
    deliverables: [
      'Web apps and APIs built in your repos and deployed to your cloud',
      'Content and ebook publishing workflows your staff can run',
      'Monitoring, backups and a handover so nothing depends on one person',
    ],
    href: '/contact',
    linkLabel: 'Tell us about your web or publishing project',
    repos: [],
  },
  {
    id: 'm365',
    service: 'Microsoft 365 and Copilot',
    summary:
      'We set up and secure Microsoft 365 for your organization, including nonprofit licensing where you qualify, and prepare it for a safe Copilot rollout.',
    deliverables: [
      'Tenant setup with multi-factor sign-in, backups and access rules',
      'Licensing reviewed so you pay only for what you use',
      'Sharing and permissions cleaned up before Copilot sees your files',
    ],
    href: '/microsoft-copilot-consulting',
    linkLabel: 'See Microsoft Copilot consulting',
    repos: [],
  },
  {
    id: 'integrations',
    service: 'Integrations and business systems',
    summary:
      'We connect the systems your organization already runs on, such as CRM, finance and Microsoft 365, so data moves between them without manual re-entry.',
    deliverables: [
      'Real-time and scheduled integrations with retries and monitoring',
      'Data flows documented from source to destination',
      'Alerts that tell your team when something breaks',
    ],
    href: '/contact',
    linkLabel: 'Tell us which systems you need connected',
    repos: [],
  },
];

const experience =
  'Our engineers bring more than 25 years of hands-on experience building, shipping and running production software, from .NET Framework systems to AI agents on Azure.';
const intro =
  'As forward-deployed engineers we work inside your repos, standups and Azure tenant with your team, deliver the work below, then hand everything over so your people can run it. The open-source projects below are samples of our code, not the limit of what we build.';
const reposLabel = 'Sample open-source work:';

describe('Capabilities', () => {
  it('renders the section landmark, kicker, heading, experience line and intro in order', () => {
    const { container } = setup();
    const section = container.querySelector('section#capabilities');
    expect(section).toHaveAttribute('aria-labelledby', 'capabilities-heading');
    const wrap = section?.querySelector('.container');
    const kids = Array.from(wrap?.children ?? []);
    expect(kids[0]).toHaveClass('section-kicker');
    expect(defined(kids[0]).textContent).toBe('What you get');
    expect(defined(kids[1]).tagName).toBe('H2');
    expect(defined(kids[1]).id).toBe('capabilities-heading');
    expect(defined(kids[1]).textContent).toBe('What an embedded engineer brings to your team');
    expect(defined(kids[2]).tagName).toBe('P');
    expect(defined(kids[2]).textContent).toBe(experience);
    expect(defined(kids[3]).tagName).toBe('P');
    expect(defined(kids[3]).textContent).toBe(intro);
  });

  it('renders 6 h3 services in order', () => {
    setup();
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(expected.map((e) => e.service));
  });

  it('renders each area summary, deliverables and link', () => {
    const { container } = setup();
    const articles = Array.from(container.querySelectorAll('article'));
    expect(articles).toHaveLength(6);
    expected.forEach((e, i) => {
      const a = defined(articles[i]);
      expect(Array.from(a.querySelectorAll(':scope > p')).map((p) => p.textContent)).toContain(e.summary);
      expect(Array.from(a.querySelectorAll('ul.capability-deliverables li')).map((li) => li.textContent)).toEqual(e.deliverables);
      const link = a.querySelector(`a[href="${e.href}"]:not([target])`);
      expect(link?.textContent).toBe(e.linkLabel);
    });
  });

  it('renders repo links with new-tab attributes and summaries only where repos exist', () => {
    const { container } = setup();
    const articles = Array.from(container.querySelectorAll('article'));
    expected.forEach((e, i) => {
      const a = defined(articles[i]);
      const list = a.querySelector('ul.capability-repos');
      const labelShown = Array.from(a.querySelectorAll('p')).some((p) => p.textContent === reposLabel);
      if (e.repos.length === 0) {
        expect(list).toBeNull();
        expect(labelShown).toBe(false);
        expect(a.textContent).not.toContain(reposLabel);
        return;
      }
      expect(labelShown).toBe(true);
      const items = Array.from(list?.querySelectorAll('li') ?? []);
      expect(items).toHaveLength(e.repos.length);
      e.repos.forEach((r, j) => {
        const link = defined(items[j]).querySelector('a');
        expect(link).toHaveAttribute('href', r.url);
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        expect(link?.textContent).toBe(`${r.name} (opens in a new tab)`);
        expect(defined(items[j]).textContent).toBe(`${r.name} (opens in a new tab) — ${r.summary}`);
      });
    });
  });

  it('links to the GitHub org', () => {
    setup();
    const link = screen.getAllByRole('link').find((l) => l.getAttribute('href') === 'https://github.com/kdcllc') as HTMLElement;
    expect(link.textContent).toBe('See all our open-source projects on GitHub (opens in a new tab)');
    expect(link).toHaveAttribute('href', 'https://github.com/kdcllc');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
