import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { faqsByPath } from '../content/faqs';
import { getOffer } from '../content/offers';
import { readinessStages, ROADMAP_SOURCE, valueDrivers } from '../content/roadmap';
import { AIStrategyRoadmapPage } from './AIStrategyRoadmapPage';
import { defined } from '../test/defined';

const renderPage = () =>
  render(
    <MemoryRouter>
      <AIStrategyRoadmapPage />
    </MemoryRouter>,
  );

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AIStrategyRoadmapPage', () => {
  it('renders one h1, five stage h2s, the driver names, FAQs, a Microsoft citation, and the contact link', () => {
    renderPage();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const stage of readinessStages) {
      expect(screen.getByRole('heading', { level: 2, name: stage.name })).toBeInTheDocument();
    }
    for (const driver of valueDrivers) {
      expect(screen.getByRole('heading', { level: 3, name: driver.name })).toBeInTheDocument();
    }
    for (const faq of defined(faqsByPath['/ai-strategy-roadmap'])) {
      expect(screen.getByText(faq.question)).toBeInTheDocument();
    }
    const sourceSection = screen.getByRole('heading', { name: 'Source and attribution' }).closest('section') as HTMLElement;
    expect(within(sourceSection).getByText(/published by Microsoft/)).toBeInTheDocument();

    const booking = screen.getAllByRole('link', { name: 'Start a strategy conversation' });
    expect(booking.length).toBeGreaterThan(0);
    for (const link of booking) expect(link).toHaveAttribute('href', '/contact?topic=ai-strategy');
    const message = screen.getAllByRole('link', { name: 'Send us a message' });
    expect(message.length).toBeGreaterThan(0);
    for (const link of message) expect(link).toHaveAttribute('href', '/contact?topic=ai-strategy');
  });

  it('frames the page as a free self-assessment and leads to the Diagnostic Sprint and pricing', () => {
    const { container } = renderPage();
    const sprint = getOffer('diagnostic-sprint');

    const hero = container.querySelector<HTMLElement>('.page-hero')!;
    expect(within(hero).getByText(/free self-assessment framework/i)).toBeInTheDocument();
    const plan = screen.getByRole('heading', { level: 2, name: 'Turn your stage into a plan' }).closest('section') as HTMLElement;
    const callout = within(plan).getByRole('complementary', { name: `Starting offer: ${sprint.name}` });
    expect(within(callout).getByText(sprint.startingPrice)).toBeInTheDocument();
    expect(within(callout).getByRole('link', { name: 'See pricing and terms' })).toHaveAttribute('href', '/pricing#diagnostic-sprint');

    const pricing = screen.getByRole('link', { name: 'See pricing' });
    expect(pricing).toHaveAttribute('href', '/pricing');
  });

  it('opens the source link safely in a new tab when a url is configured', () => {
    renderPage();
    const source = screen.queryByRole('link', { name: /The AI Strategy Roadmap: How organizations.*\(opens in a new tab\)$/ });
    if (ROADMAP_SOURCE.url !== null) {
      expect(source).not.toBeNull();
      expect(source).toHaveAttribute('href', ROADMAP_SOURCE.url);
      expect(source).toHaveAttribute('target', '_blank');
      expect(source).toHaveAttribute('rel', 'noopener noreferrer');
    } else {
      expect(source).toBeNull();
    }
  });

  it('scopes the live region to the stage name and count sentence only', () => {
    renderPage();
    const result = screen.getByTestId('selfcheck-result');
    expect(result).not.toHaveAttribute('aria-live');
    const live = result.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(live).toHaveAttribute('aria-atomic', 'true');
    expect(within(live).getByText('Exploring', { selector: 'p' })).toBeInTheDocument();
    expect(within(live).queryByRole('link')).toBeNull();
    expect(within(live).queryByText(/Next step:/)).toBeNull();
  });

  it('updates the suggested stage from self-check selections without calling fetch', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    renderPage();

    const result = screen.getByTestId('selfcheck-result');
    expect(within(result).getByText('Exploring', { selector: 'p' })).toBeInTheDocument();

    const scaling = readinessStages.find((stage) => stage.id === 'scaling')!;
    fireEvent.click(screen.getByLabelText(defined(scaling.signals[0])));
    fireEvent.click(screen.getByLabelText(defined(scaling.signals[1])));
    expect(within(result).getByText('Scaling', { selector: 'p' })).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(defined(scaling.signals[0])));
    fireEvent.click(screen.getByLabelText(defined(scaling.signals[1])));
    expect(within(result).getByText('Exploring', { selector: 'p' })).toBeInTheDocument();

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reports total selected separately from matches, with agreement and tie note', () => {
    renderPage();
    const result = screen.getByTestId('selfcheck-result');
    const scaling = readinessStages.find((stage) => stage.id === 'scaling')!;
    fireEvent.click(screen.getByLabelText(defined(scaling.signals[0])));
    fireEvent.click(screen.getByLabelText(defined(scaling.signals[1])));
    expect(within(result).getByText('You selected 2 statements; 2 match Scaling.')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(defined(scaling.signals[0])));
    fireEvent.click(screen.getByLabelText(defined(scaling.signals[1])));

    const exploring = readinessStages.find((stage) => stage.id === 'exploring')!;
    const planning = readinessStages.find((stage) => stage.id === 'planning')!;
    fireEvent.click(screen.getByLabelText(defined(exploring.signals[0])));
    expect(within(result).getByText('You selected 1 statement; 1 matches Exploring.')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(defined(planning.signals[0])));
    expect(within(result).getByText('Exploring', { selector: 'p' })).toBeInTheDocument();
    expect(result.textContent).toContain('You selected 2 statements; 1 matches Exploring.');
    expect(result.textContent).toContain('Ties go to the earlier stage.');
  });
});
