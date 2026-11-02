import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import FaqSection from '../components/FaqSection';
import { isAllowedBookingsUrl } from './contact';
import { renderHeadTags } from './head';
import { NOT_FOUND_ROUTE, getRoute, siteRoutes } from './routes';
import type { SiteRoute } from './types';

const EXPECTED_PATHS = [
  '/',
  '/services',
  '/ai-strategy-roadmap',
  '/about',
  '/contact',
  '/case-studies',
  '/projects',
  '/clients',
  '/azure-migration-modernization',
  '/microsoft-copilot-consulting',
  '/ai-agent-development-azure',
  '/dotnet-modernization',
  '/for-ministries',
  '/azure-cost-optimization',
];

describe('site registry (AC1)', () => {
  it('lists exactly the 14 indexable paths', () => {
    expect(siteRoutes.map((r) => r.path).sort()).toEqual([...EXPECTED_PATHS].sort());
    expect(siteRoutes.map((r) => r.path)).not.toContain('/contact/thank-you');
    expect(siteRoutes.map((r) => r.path)).not.toContain('/azure-consulting-north-carolina');
  });

  it('has unique titles and unique 50-160 char descriptions', () => {
    expect(new Set(siteRoutes.map((r) => r.title)).size).toBe(siteRoutes.length);
    expect(new Set(siteRoutes.map((r) => r.description)).size).toBe(siteRoutes.length);
    for (const r of siteRoutes) {
      expect(r.description.length, r.path).toBeGreaterThanOrEqual(50);
      expect(r.description.length, r.path).toBeLessThanOrEqual(160);
    }
  });

  it('derives markdownPath and requires serviceName for services', () => {
    for (const r of siteRoutes) {
      expect(r.markdownPath).toBe(r.path === '/' ? '/index.md' : `${r.path}.md`);
      if (r.kind === 'service') expect(r.serviceName).toBeTruthy();
      else expect('serviceName' in r && r.serviceName !== undefined).toBe(false);
    }
  });
});

describe('renderHeadTags (AC2)', () => {
  it('renders full head for a service route', () => {
    const html = renderHeadTags(getRoute('/microsoft-copilot-consulting')!);
    expect(html).toContain('<link rel="canonical" href="https://kingdavidconsulting.com/microsoft-copilot-consulting"');
    expect(html).toContain('<meta property="og:site_name" content="King David Consulting LLC"');
    expect(html).toContain('<meta name="twitter:title"');
    expect(html).toContain('Microsoft Copilot Consulting | King David Consulting LLC');
    expect(html).toContain('FAQPage');
    expect(html).toContain('BreadcrumbList');
    expect(html).toContain('index, follow');
    expect(html).toContain('/microsoft-copilot-consulting.md');
    expect(html).toContain('data-route-head=""');
  });

  it('renders noindex without markdown alternate for the 404 route', () => {
    const html = renderHeadTags(NOT_FOUND_ROUTE);
    expect(html).toContain('noindex');
    expect(html).not.toContain('text/markdown');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('og:url');
    expect(html).not.toContain('BreadcrumbList');
    expect(siteRoutes).not.toContain(NOT_FOUND_ROUTE);
  });
});

describe('escaping (AC3)', () => {
  it('escapes quotes, angle brackets and script terminators', () => {
    const route: SiteRoute = {
      ...getRoute('/about')!,
      description: 'A "quoted" <b>bold</b> </script><script>alert(1)</script> description that is long enough.',
    };
    const html = renderHeadTags(route);
    expect(html).not.toContain('</script><script>alert(1)');
    expect(html).not.toContain('<b>bold</b>');
    expect(html).not.toContain('"quoted"');
    expect(html).toContain('&quot;quoted&quot;');
    expect(html).toContain('&lt;/script&gt;');
  });

  it('escapes < in JSON-LD', () => {
    const route: SiteRoute = { ...getRoute('/microsoft-copilot-consulting')!, description: 'x </script> y '.repeat(5) };
    const html = renderHeadTags(route);
    const ld = html.split('<script').slice(1).join('<script');
    expect(ld).toContain('\\u003c/script>');
    expect(ld.match(/<\/script>/g)!.length).toBe(html.split('<script').length - 1);
  });
});

describe('isAllowedBookingsUrl (AC4)', () => {
  it('accepts https Microsoft bookings hosts', () => {
    expect(isAllowedBookingsUrl('https://bookings.cloud.microsoft/book/x/')).toBe(true);
    expect(isAllowedBookingsUrl('https://outlook.office365.com/book/x/')).toBe(true);
  });
  it('rejects other schemes and hosts', () => {
    expect(isAllowedBookingsUrl('http://bookings.cloud.microsoft/book/x/')).toBe(false);
    expect(isAllowedBookingsUrl('https://evil.example/book/x/')).toBe(false);
    expect(isAllowedBookingsUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('FaqSection (AC5)', () => {
  const faqs = [
    { question: 'Q one?', answer: 'A one.' },
    { question: 'Q two?', answer: 'A two.' },
  ];
  it('renders heading and every question/answer', () => {
    render(<FaqSection faqs={faqs} />);
    expect(screen.getByRole('heading', { name: 'Frequently asked questions' })).toBeInTheDocument();
    for (const f of faqs) {
      expect(screen.getByText(f.question)).toBeInTheDocument();
      expect(screen.getByText(f.answer)).toBeInTheDocument();
    }
  });
  it('renders nothing for an empty list', () => {
    const { container } = render(<FaqSection faqs={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
