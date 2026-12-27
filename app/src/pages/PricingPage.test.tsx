import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { faqsByPath } from '../content/faqs';
import { ENGAGEMENT_TERMS, RESPONSE_PROMISE, STEWARDSHIP_RATE, offers } from '../content/offers';
import { PricingPage } from './PricingPage';
import { defined } from '../test/defined';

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

const setup = () =>
  render(
    <MemoryRouter>
      <PricingPage />
    </MemoryRouter>,
  );

describe('PricingPage', () => {
  it('renders exactly one h1 and no skipped heading levels', () => {
    const { container } = setup();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const levels = [...container.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => Number(h.tagName[1]));
    levels.forEach((level, i) => {
      if (i > 0) expect(level - defined(levels[i - 1])).toBeLessThanOrEqual(1);
    });
  });

  it('renders every offer name and starting price', () => {
    const { container } = setup();
    for (const offer of offers) {
      const article = container.querySelector<HTMLElement>(`article#${offer.id}`)!;
      expect(within(article).getByRole('heading', { name: offer.name })).toBeTruthy();
      expect(within(article).getByText(offer.startingPrice)).toBeTruthy();
    }
  });

  it('does not claim every term applies to every engagement or imply a phone line', () => {
    const { container } = setup();
    expect(container.textContent).not.toMatch(/apply to every engagement|before you call|six ways|four things/i);
  });

  it('shows the stewardship rate with a link to /for-ministries', () => {
    setup();
    expect(screen.getByText(STEWARDSHIP_RATE)).toBeTruthy();
    expect(screen.getAllByRole('link').some((a) => a.getAttribute('href') === '/for-ministries')).toBe(true);
  });

  it('lists every engagement term title inside #terms', () => {
    const { container } = setup();
    const terms = container.querySelector<HTMLElement>('#terms')!;
    expect(terms).not.toBeNull();
    for (const term of ENGAGEMENT_TERMS) {
      expect(within(terms).getByText(term.title)).toBeTruthy();
      expect(within(terms).getByText(term.detail)).toBeTruthy();
    }
  });

  it('shows the response promise and links to /contact', () => {
    setup();
    expect(screen.getByText(RESPONSE_PROMISE)).toBeTruthy();
    expect(screen.getAllByRole('link').some((a) => a.getAttribute('href') === '/contact')).toBe(true);
  });

  it('renders the /pricing FAQs from content/faqs, whatever they are', () => {
    const { container } = setup();
    const summaries = [...container.querySelectorAll('details summary')].map((s) => s.textContent);
    expect(summaries).toEqual((faqsByPath['/pricing'] ?? []).map((f) => f.question));
  });

  it('contains no banned phrase and no email address', () => {
    const { container } = setup();
    const text = (document.body.textContent ?? '').toLowerCase();
    for (const phrase of BANNED) expect(text).not.toContain(phrase);
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });
});
