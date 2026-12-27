import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { offers } from '../content/offers';
import Offers from './Offers';

const setup = (props: React.ComponentProps<typeof Offers> = {}) =>
  render(
    <MemoryRouter>
      <Offers {...props} />
    </MemoryRouter>,
  );

describe('Offers', () => {
  it('defaults to the full variant with h2 headings', () => {
    const { container } = setup();
    expect(container.querySelectorAll('article')).toHaveLength(offers.length);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(offers.length);
    expect(screen.queryByRole('link', { name: 'See pricing and terms' })).toBeNull();
  });

  it('full variant renders an article per offer with id, price, deliverables, audience and drivers', () => {
    const { container } = setup({ variant: 'full' });
    const articles = [...container.querySelectorAll('article')];
    expect(articles.map((a) => a.id)).toEqual(offers.map((o) => o.id));
    for (const offer of offers) {
      const article = container.querySelector<HTMLElement>(`article#${offer.id}`)!;
      const scope = within(article);
      expect(scope.getByRole('heading', { name: offer.name })).toBeTruthy();
      expect(scope.getByText(offer.startingPrice)).toBeTruthy();
      expect(scope.getByText(offer.duration)).toBeTruthy();
      expect(scope.getByText(offer.summary)).toBeTruthy();
      for (const item of offer.deliverables) expect(scope.getByText(item)).toBeTruthy();
      expect(scope.getByText(offer.forWho)).toBeTruthy();
      expect(scope.getByText(offer.priceDrivers)).toBeTruthy();
      expect(article.getAttribute('aria-labelledby')).toBe(scope.getByRole('heading', { name: offer.name }).id);
    }
  });

  it('summary variant shows names, prices, durations, summaries and the pricing link, without deliverables', () => {
    const { container } = setup({ variant: 'summary' });
    for (const offer of offers) {
      const heading = screen.getByRole('heading', { name: offer.name });
      expect(within(heading.closest('article')!).getByText(offer.duration)).toBeTruthy();
      expect(screen.getByText(offer.startingPrice)).toBeTruthy();
      expect(screen.getByText(offer.summary)).toBeTruthy();
      for (const item of offer.deliverables) expect(screen.queryByText(item)).toBeNull();
    }
    expect(container.querySelectorAll('ul')).toHaveLength(0);
    expect(screen.getByRole('link', { name: 'See pricing and terms' }).getAttribute('href')).toBe('/pricing');
  });

  it.each(['full', 'summary'] as const)('%s variant follows headingLevel', (variant) => {
    setup({ variant, headingLevel: 3 });
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(offers.length);
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
  });
});
