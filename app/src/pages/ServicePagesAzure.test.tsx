import type { ComponentType } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { getOffer, type OfferId } from '../content/offers';
import { AzureCostOptimizationPage } from './AzureCostOptimizationPage';
import { AzureMigrationModernizationPage } from './AzureMigrationModernizationPage';
import { DotnetModernizationPage } from './DotnetModernizationPage';

const BANNED =
  /digital transformation|unlock value|holistic|end-to-end solutions|readiness journey|cutting-edge|best-in-class|partner on your journey|proven track record|heavy technical noise/i;
const FRAMEWORK = /readiness stage|value driver|Exploring|Realizing/i;

const pages: { path: string; Page: ComponentType; offerId: OfferId }[] = [
  { path: '/azure-migration-modernization', Page: AzureMigrationModernizationPage, offerId: 'diagnostic-sprint' },
  { path: '/dotnet-modernization', Page: DotnetModernizationPage, offerId: 'diagnostic-sprint' },
  { path: '/azure-cost-optimization', Page: AzureCostOptimizationPage, offerId: 'azure-cost-review' },
];

const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

describe.each(pages)('service page $path', ({ Page, offerId }) => {
  const setup = () =>
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
  const offer = getOffer(offerId);

  it('has one h1', () => {
    const { container } = setup();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
  });

  it('shows the mapped offer name and starting price from offers.ts', () => {
    const { container } = setup();
    const callout = container.querySelector(`aside[aria-label="Starting offer: ${offer.name}"]`);
    expect(callout).not.toBeNull();
    expect(callout?.textContent).toContain(offer.name);
    expect(callout?.textContent).toContain(offer.startingPrice);
  });

  it('links to the offer on /pricing from the hero', () => {
    const { container } = setup();
    expect(container.querySelector(`.page-hero a[href="/pricing#${offer.id}"]`)).not.toBeNull();
  });

  it('orders the sections', () => {
    const { container } = setup();
    const order = ['Problems we fix', 'Fit', 'Deliverables', 'Process', 'Start here', 'Related'];
    const kickers = [...container.querySelectorAll('.section-kicker')].map((k) => k.textContent ?? '');
    expect(kickers.filter((k) => order.includes(k))).toEqual(order);
  });

  it('renders the fit list with both headings', () => {
    const { container } = setup();
    const headings = [...container.querySelectorAll('h3')].map((h) => h.textContent);
    expect(headings).toContain('This is a fit if');
    expect(headings).toContain('Probably not a fit if');
  });

  it('has no stage/driver framework wording and no banned phrase', () => {
    const { container } = setup();
    expect(container.textContent).not.toMatch(FRAMEWORK);
    expect(container.textContent).not.toMatch(BANNED);
  });

  it('has at least 350 words of body copy outside the FAQ', () => {
    const { container } = setup();
    const faqHeading = [...container.querySelectorAll('h2')].find((h) => h.textContent === 'Frequently asked questions');
    const faqText = faqHeading?.closest('section')?.textContent ?? '';
    const body = (container.textContent ?? '').replace(faqText, '');
    expect(faqText.length).toBeGreaterThan(0);
    expect(wordCount(body)).toBeGreaterThanOrEqual(350);
  });
});

describe('/azure-cost-optimization deliverables', () => {
  it('lists exactly the Azure Cost Review deliverables', () => {
    const { container } = render(
      <MemoryRouter>
        <AzureCostOptimizationPage />
      </MemoryRouter>,
    );
    const heading = [...container.querySelectorAll('h2')].find((h) => h.textContent === 'What we build and hand over');
    const items = [...heading!.closest('section')!.querySelectorAll('li')].map((li) => (li.textContent ?? '').toLowerCase());
    const { deliverables } = getOffer('azure-cost-review');
    expect(items).toHaveLength(deliverables.length);
    deliverables.forEach((d, i) => expect(items[i]).toContain(d.toLowerCase()));
  });
});
