import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import About from './About';
import DeliveryProcess from './DeliveryProcess';
import Hero from './Hero';
import { CAPACITY_LINE, ENGAGEMENT_TERMS } from '../content/offers';

const r = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('About', () => {
  it('renders a heading and the about section landmark', () => {
    const { container } = r(<About />);
    expect(container.querySelector('section#about')).not.toBeNull();
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(0);
  });

  it('is unnamed, covers capacity, links to /work and /about when asked', () => {
    const { container } = r(<About linkToAbout />);
    expect(screen.getByRole('heading', { level: 2, name: 'Who does the work' })).toBeInTheDocument();
    expect(screen.getByText(CAPACITY_LINE)).toBeInTheDocument();
    expect(container.querySelector('a[href="/work"]')).not.toBeNull();
    expect(container.querySelector('a[href="/about"]')).not.toBeNull();
    expect(container.textContent).not.toMatch(/\b(I|my)\b|\d+\+? years|certified/i);
  });
});

describe('Hero', () => {
  it('renders one h1, a section landmark and the hero logo', () => {
    const { container } = r(<Hero />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(container.querySelector('section')).not.toBeNull();
    expect(container.querySelector('img.hero-logo')).toHaveAttribute('width', '823');
    expect(container.querySelector('img.hero-logo')).toHaveAttribute('height', '543');
    expect(container.querySelector('img.hero-logo')).toHaveAttribute('fetchpriority', 'high');
  });

  it('has the exact H1, eyebrow, CTAs, capacity line and no stage chips or driver cards', () => {
    const { container } = r(<Hero />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Senior Azure, .NET and AI engineering, embedded with your team and shipping to production.',
    );
    expect(screen.getByText('Forward-deployed engineering for Microsoft, Azure and .NET teams')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tell us about your project' })).toHaveAttribute('href', '/contact');
    expect(screen.getByRole('link', { name: 'See pricing' })).toHaveAttribute('href', '/pricing');
    expect(screen.getByText(CAPACITY_LINE)).toBeInTheDocument();
    expect(container.querySelector('.hero-chip, .hero-proof-card')).toBeNull();
  });
});

describe('DeliveryProcess', () => {
  it('renders a heading and the approach section landmark', () => {
    const { container } = r(<DeliveryProcess />);
    expect(container.querySelector('section#approach')).not.toBeNull();
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(0);
  });

  it('shows 4 steps, all 4 engagement terms and no stage wording', () => {
    const { container } = r(<DeliveryProcess />);
    expect(screen.getByRole('heading', { level: 2, name: 'How embedded engineering works' })).toBeInTheDocument();
    const steps = Array.from(container.querySelectorAll('ol.process-grid > li'));
    expect(steps.map((s) => s.querySelector('h3')?.textContent)).toEqual([
      'Diagnose', 'Build in your systems', 'Ship to production', 'Hand over',
    ]);
    steps.forEach((s) => expect(s.textContent).toContain('You get:'));
    for (const term of ENGAGEMENT_TERMS) {
      expect(screen.getByRole('heading', { level: 3, name: term.title })).toBeInTheDocument();
      expect(screen.getByText(term.detail)).toBeInTheDocument();
    }
    expect(container.querySelector('.process-step-tag')).toBeNull();
    expect(container.textContent).not.toMatch(/stage|readiness/i);
  });
});
