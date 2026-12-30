import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { HomePage } from './HomePage';
import { RESPONSE_PROMISE } from '../content/offers';
import { defined } from '../test/defined';

const banned =
  /digital transformation|unlock value|holistic|end-to-end solutions|readiness journey|cutting-edge|best-in-class|partner on your journey|proven track record|heavy technical noise/i;

const setup = () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }));
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
};

describe('HomePage', () => {
  it('renders the exact H1', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Forward-deployed Azure and AI engineers, embedded with your team, shipping to production.',
    );
    expect(screen.getByText('Forward-deployed engineering (FDE) for businesses and ministries')).toBeInTheDocument();
  });

  it('orders the sections as specified', () => {
    setup();
    const nodes: Node[] = [
      screen.getByRole('heading', { level: 1 }),
      screen.getByLabelText('Proof at a glance'),
      screen.getByRole('heading', { level: 2, name: /do we solve your problem/i }),
      screen.getByRole('heading', { level: 2, name: 'How embedded engineering works' }),
      screen.getByRole('heading', { level: 2, name: 'What it costs to start' }),
      screen.getByRole('heading', { level: 2, name: 'kdcllc/skills' }),
      screen.getByRole('heading', { level: 2, name: /technology stewardship for ministries/i }),
      screen.getByRole('heading', { level: 2, name: 'Who does the work' }),
      screen.getByRole('heading', { level: 2, name: 'Frequently asked questions' }),
      screen.getByRole('heading', { level: 2, name: 'What is the smallest next step?' }),
      screen.getByRole('heading', { level: 2, name: 'Tell us about your project.' }),
    ];
    for (let i = 0; i < nodes.length - 1; i += 1) {
      expect(Boolean(defined(nodes[i]).compareDocumentPosition(defined(nodes[i + 1])) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    }
  });

  it('has no framework remnants and no banned phrases', () => {
    const { container } = setup();
    expect(screen.queryByText(/exploring/i)).toBeNull();
    expect(screen.queryByText(/value driver/i)).toBeNull();
    expect(screen.queryByText(/driver 1/i)).toBeNull();
    expect(container.textContent).not.toMatch(banned);
  });

  it('does not render client logos, case studies or projects', () => {
    setup();
    expect(screen.queryByRole('heading', { name: /previous client engagements/i })).toBeNull();
  });

  it('has exactly one CTA band, a pricing link and the response promise', () => {
    const { container } = setup();
    expect(container.querySelectorAll('section.cta-band')).toHaveLength(1);
    const band = container.querySelector<HTMLElement>('section.cta-band')!;
    expect(band.querySelector('a[href="/pricing"]')).not.toBeNull();
    expect(within(band).getByText(new RegExp(RESPONSE_PROMISE))).toBeTruthy();
  });
});
