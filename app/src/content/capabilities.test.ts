import { describe, expect, it } from 'vitest';
import { siteRoutes } from '../site/routes';
import * as capabilitiesModule from './capabilities';
import {
  CAPABILITIES_HEADING,
  CAPABILITIES_INTRO,
  CAPABILITIES_KICKER,
  CAPABILITIES_ORG_LINK_LABEL,
  CAPABILITIES_REPOS_LABEL,
  EXPERIENCE_LINE,
  GITHUB_ORG_URL,
  capabilities,
} from './capabilities';
import { MINISTRIES_INTRO } from './ministries';

describe('capabilities content contract', () => {
  it('pins the section strings', () => {
    expect(EXPERIENCE_LINE).toBe(
      'Our engineers bring more than 25 years of hands-on experience building, shipping and running production software, from .NET Framework systems to AI agents on Azure.',
    );
    expect(CAPABILITIES_KICKER).toBe('What you get');
    expect(CAPABILITIES_HEADING).toBe('What an embedded engineer brings to your team');
    expect(CAPABILITIES_INTRO).toBe(
      'As forward-deployed engineers we work inside your repos, standups and Azure tenant with your team, deliver the work below, then hand everything over so your people can run it. The open-source projects below are samples of our code, not the limit of what we build.',
    );
    expect(CAPABILITIES_REPOS_LABEL).toBe('Sample open-source work:');
    expect(GITHUB_ORG_URL).toBe('https://github.com/kdcllc');
    expect(CAPABILITIES_ORG_LINK_LABEL).toBe('See all our open-source projects on GitHub');
  });

  it('pins area ids in order', () => {
    expect(capabilities.map((c) => c.id)).toEqual(['dotnet', 'azure', 'ai', 'web', 'm365', 'integrations']);
  });

  it('pins each area service, href, linkLabel, summary and deliverables', () => {
    const view = capabilities.map(({ id, service, href, linkLabel, summary, deliverables }) => ({
      id,
      service,
      href,
      linkLabel,
      summary,
      deliverables,
    }));
    expect(view).toEqual([
      {
        id: 'dotnet',
        service: '.NET application engineering',
        href: '/dotnet-modernization',
        linkLabel: 'See .NET modernization',
        summary:
          'An embedded engineer joins your team to modernize .NET Framework applications onto modern .NET and Azure, one service at a time, while the business keeps running.',
        deliverables: [
          'An upgrade plan ranked by risk and value, agreed with your team',
          'Modernized services shipped through your own pipelines, with tests',
          'Runbooks and architecture decision records your engineers can maintain',
        ],
      },
      {
        id: 'azure',
        service: 'Azure platform, migration and security',
        href: '/azure-migration-modernization',
        linkLabel: 'See Azure migration and modernization',
        summary:
          'We work in your Azure tenant to move workloads, set up the platform underneath them and lock down access, with infrastructure as code your team keeps.',
        deliverables: [
          'Terraform or Bicep for every resource we create',
          'Identity, secrets and access set up with least privilege',
          'Cost and reliability checks built into your deployment pipeline',
        ],
      },
      {
        id: 'ai',
        service: 'AI agents and automation',
        href: '/ai-agent-development-azure',
        linkLabel: 'See AI agent development on Azure',
        summary:
          'We build AI agents and automations inside your systems, connected to your data and tools, with evaluation tests that show whether they work before they reach your users.',
        deliverables: [
          'A working agent in your environment early, improved in reviewable increments',
          'Evaluation gates and guardrails your team can run and extend',
          "Model and framework choices that fit your architecture, not a vendor's",
        ],
      },
      {
        id: 'web',
        service: 'Web apps and digital publishing',
        href: '/contact',
        linkLabel: 'Tell us about your web or publishing project',
        summary:
          'We build and run web apps, APIs and publishing systems, from streaming and content sites to ebooks, on platforms your team can maintain.',
        deliverables: [
          'Web apps and APIs built in your repos and deployed to your cloud',
          'Content and ebook publishing workflows your staff can run',
          'Monitoring, backups and a handover so nothing depends on one person',
        ],
      },
      {
        id: 'm365',
        service: 'Microsoft 365 and Copilot',
        href: '/microsoft-copilot-consulting',
        linkLabel: 'See Microsoft Copilot consulting',
        summary:
          'We set up and secure Microsoft 365 for your organization, including nonprofit licensing where you qualify, and prepare it for a safe Copilot rollout.',
        deliverables: [
          'Tenant setup with multi-factor sign-in, backups and access rules',
          'Licensing reviewed so you pay only for what you use',
          'Sharing and permissions cleaned up before Copilot sees your files',
        ],
      },
      {
        id: 'integrations',
        service: 'Integrations and business systems',
        href: '/contact',
        linkLabel: 'Tell us which systems you need connected',
        summary:
          'We connect the systems your organization already runs on, such as CRM, finance and Microsoft 365, so data moves between them without manual re-entry.',
        deliverables: [
          'Real-time and scheduled integrations with retries and monitoring',
          'Data flows documented from source to destination',
          'Alerts that tell your team when something breaks',
        ],
      },
    ]);
    for (const c of capabilities) expect(c.deliverables, c.id).toHaveLength(3);
  });

  it('pins each area repo names in order and every repo summary', () => {
    expect(capabilities.map((c) => [c.id, c.repos.map((r) => r.name)])).toEqual([
      ['dotnet', ['CronScheduler.AspNetCore', 'Moedim.Mapper']],
      ['azure', ['Bet.Extensions', 'Moedim.ACA.Sessions']],
      ['ai', ['Moedim.Mcp.Fabric', 'skills']],
      ['web', []],
      ['m365', []],
      ['integrations', []],
    ]);
    expect(capabilities.flatMap((c) => c.repos.map((r) => r.summary))).toEqual([
      'Cron job scheduling for ASP.NET Core and .NET hosted services.',
      'A C# source generator for object mapping at compile time.',
      'Extensions that add Kubernetes support to .NET projects.',
      'A library for dynamic sessions in Azure Container Apps.',
      'A Model Context Protocol server that exposes Microsoft Fabric semantic models to AI agents.',
      'Agent orchestration and evaluation-gate skills for AI coding agents.',
    ]);
  });

  it('gives every repo a kdcllc github url and no duplicate names', () => {
    const repos = capabilities.flatMap((c) => c.repos);
    for (const r of repos) expect(r.url).toBe(`https://github.com/kdcllc/${r.name}`);
    expect(new Set(repos.map((r) => r.name)).size).toBe(repos.length);
  });

  it('links every area to a site route', () => {
    const paths = siteRoutes.map((r) => r.path);
    for (const c of capabilities) expect(paths, c.id).toContain(c.href);
  });

  it('contains no star, download or user counts', () => {
    expect(JSON.stringify(capabilitiesModule)).not.toMatch(/\d\s*(?:star|download|user)/i);
  });

  it('states the experience and the examples-not-the-limit framing', () => {
    expect(EXPERIENCE_LINE).toContain('more than 25 years');
    expect(MINISTRIES_INTRO).toContain('not the limit');
    expect(CAPABILITIES_INTRO).toContain('not the limit');
  });
});
