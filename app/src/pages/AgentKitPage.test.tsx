import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AGENT_KIT_FORM_INTRO, AGENT_KIT_HERO, AGENT_KIT_MINISTRY, AGENT_KIT_OFFERS, AGENT_KIT_PROOF } from '../content/agentKit';
import { defined } from '../test/defined';
import { AgentKitPage } from './AgentKitPage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <AgentKitPage />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise<Response>(() => {})),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AgentKitPage', () => {
  it('has one h1 and the sections in order', () => {
    const { container } = renderPage();
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([AGENT_KIT_HERO.headline]);
    const sections = [...container.querySelectorAll('section')].map((s) => s.className.split(' ')[0]);
    expect(sections).toEqual([
      'agent-kit__hero',
      'agent-kit__proof',
      'agent-kit__offers',
      'agent-kit__form',
      'agent-kit__ministry',
      'agent-kit__next',
      'pillar-section',
      'pillar-section',
      'pillar-section',
      'pillar-section',
      'pillar-section',
    ]);
    const form = defined(container.querySelector<HTMLElement>('section#waitlist'));
    expect(within(form).getByRole('form', { name: AGENT_KIT_FORM_INTRO.heading })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'What you get',
      AGENT_KIT_FORM_INTRO.heading,
      'What happens next',
      'How install works',
      'What your team gets',
      'Guardrails',
      'Questions about agent-kit',
      'From the blog',
    ]);
    expect(screen.getByRole('heading', { name: 'What happens next' })).toBeInTheDocument();
  });

  it('shows three proof items and three offers without prices', () => {
    const { container } = renderPage();
    const proof = [...container.querySelectorAll('.agent-kit__proof li')].map((li) => li.textContent);
    expect(proof).toEqual([...AGENT_KIT_PROOF]);
    const offers = defined(container.querySelector<HTMLElement>('.agent-kit__offers'));
    expect(within(offers).getByRole('heading', { level: 2, name: 'What you get' })).toBeInTheDocument();
    expect(
      within(offers)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(AGENT_KIT_OFFERS.map((o) => o.title));
    expect(within(offers).getAllByText('Pricing shared on the call')).toHaveLength(3);
    expect(offers.textContent).not.toContain('$');
  });

  it('links the CTA to the form and the ministry line to /for-ministries', () => {
    const { container } = renderPage();
    const hero = defined(container.querySelector<HTMLElement>('.agent-kit__hero'));
    expect(within(hero).getByRole('link', { name: 'Join the waitlist' })).toHaveAttribute('href', '#waitlist');
    expect(screen.getByRole('link', { name: AGENT_KIT_MINISTRY })).toHaveAttribute('href', '/for-ministries');
  });
});
