import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { STEWARDSHIP_RATE, getOffer, offers, type OfferId } from '../content/offers';
import { AIAgentDevelopmentAzurePage } from './AIAgentDevelopmentAzurePage';
import { ForMinistriesPage } from './ForMinistriesPage';
import { AI_STACK_LINE } from '../content/stack';
import { MicrosoftCopilotConsultingPage } from './MicrosoftCopilotConsultingPage';

const BANNED = [
  'digital transformation',
  'unlock value',
  'holistic',
  'end-to-end solutions',
  'readiness journey',
  'cutting-edge',
  'best-in-class',
  'partner on your journey',
  'proven track record',
  'heavy technical noise',
];

const pages: { path: string; Page: () => React.ReactElement; offerId: OfferId }[] = [
  { path: '/microsoft-copilot-consulting', Page: MicrosoftCopilotConsultingPage, offerId: 'copilot-readiness' },
  { path: '/ai-agent-development-azure', Page: AIAgentDevelopmentAzurePage, offerId: 'production-pilot' },
  { path: '/for-ministries', Page: ForMinistriesPage, offerId: 'diagnostic-sprint' },
];

const setup = (Page: () => React.ReactElement) =>
  render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );

describe.each(pages)('AI and ministry service page $path', ({ Page, offerId }) => {
  const offer = getOffer(offerId);

  it('renders one h1', () => {
    setup(Page);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('shows the mapped offer name and starting price from offers.ts, linking to its pricing anchor', () => {
    setup(Page);
    const callout = screen.getByLabelText(`Starting offer: ${offer.name}`);
    expect(callout).toHaveTextContent(offer.name);
    expect(callout).toHaveTextContent(offer.startingPrice);
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs).toContain(`/pricing#${offer.id}`);
  });

  it('renders a FitList with both headings', () => {
    setup(Page);
    expect(screen.getByRole('heading', { level: 3, name: 'This is a fit if' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Probably not a fit if' })).toBeInTheDocument();
  });

  it('has no framework remnants', () => {
    const { container } = setup(Page);
    expect(container.textContent).not.toMatch(/readiness stage|value driver|Exploring|Realizing/i);
  });

  it('contains no banned phrase', () => {
    const { container } = setup(Page);
    const text = (container.textContent ?? '').toLowerCase();
    for (const phrase of BANNED) expect(text).not.toContain(phrase);
  });

  it('has at least 350 words of body copy outside the FAQ', () => {
    const { container } = setup(Page);
    const faqText = container.querySelector('.pillar-faq-grid')?.closest('section')?.textContent ?? '';
    expect(faqText.length).toBeGreaterThan(0);
    const body = (container.textContent ?? '').replace(faqText, '');
    const words = body.split(/\s+/).filter(Boolean);
    expect(words.length).toBeGreaterThanOrEqual(350);
  });
});

describe('/for-ministries specifics', () => {
  it('shows the stewardship rate and links to Microsoft nonprofits', () => {
    const { container } = setup(ForMinistriesPage);
    expect(container.textContent).toContain(STEWARDSHIP_RATE);
    expect(container.querySelector('a[href="https://www.microsoft.com/en-us/nonprofits"]')).not.toBeNull();
  });

  it('places the Ministries we have served h2 between the problems and fit headings', () => {
    setup(ForMinistriesPage);
    const problems = screen.getByRole('heading', { name: 'What lean ministry teams run into' });
    const served = screen.getByRole('heading', { level: 2, name: 'Ministries we have served' });
    const fit = screen.getByRole('heading', { name: 'Is this for you?' });
    expect(problems.compareDocumentPosition(served) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(served.compareDocumentPosition(fit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('keeps the third process step within the Diagnostic Sprint scope', () => {
    setup(ForMinistriesPage);
    expect(screen.getByRole('heading', { level: 3, name: 'Scope the first fix' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Fix the first thing' })).toBeNull();
  });

  it('hero no longer names .NET', () => {
    setup(ForMinistriesPage);
    expect(screen.getByRole('heading', { level: 1 }).closest('section')).not.toHaveTextContent('.NET');
  });

  it('shows the stewardship rate in the offer callout and in the hero area', () => {
    setup(ForMinistriesPage);
    expect(screen.getByLabelText('Starting offer: Diagnostic Sprint')).toHaveTextContent(STEWARDSHIP_RATE);
    expect(screen.getByRole('heading', { level: 1 }).closest('section')).toHaveTextContent(STEWARDSHIP_RATE);
  });

  it('prints no Microsoft prices: no $ once offer starting prices are removed', () => {
    const { container } = setup(ForMinistriesPage);
    let text = container.textContent ?? '';
    for (const o of offers) text = text.split(o.startingPrice).join('');
    expect(text).not.toContain('$');
  });
});

describe('/ai-agent-development-azure specifics', () => {
  it('renders AI_STACK_LINE', () => {
    const { container } = setup(AIAgentDevelopmentAzurePage);
    expect(container.textContent).toContain(AI_STACK_LINE);
  });

  it('renders OssProof as its own section, not nested in a pillar section', () => {
    const { container } = setup(AIAgentDevelopmentAzurePage);
    const oss = container.querySelector('#open-source');
    expect(oss).not.toBeNull();
    expect(oss!.closest('.pillar-section')).toBeNull();
  });

  it('renders the kdcllc/skills repo link', () => {
    const { container } = setup(AIAgentDevelopmentAzurePage);
    expect(container.querySelector('a[href="https://github.com/kdcllc/skills"]')).not.toBeNull();
  });
});
