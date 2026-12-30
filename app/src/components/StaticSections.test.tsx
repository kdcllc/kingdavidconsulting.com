import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import About from './About';
import DeliveryProcess from './DeliveryProcess';
import Hero from './Hero';
import { EXPERIENCE_LINE } from '../content/capabilities';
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
    expect((container.textContent ?? '').replace(EXPERIENCE_LINE, '')).not.toMatch(/\b(I|my)\b|\d+\+? years|certified/i);
  });

  it('opens the What to expect list with the platform and languages point', () => {
    const { container } = r(<About />);
    expect(container.querySelector('.about-points li')?.textContent).toBe(
      'Senior engineers who build on Azure and AI in .NET, Python, Rust and TypeScript.',
    );
  });
});

describe('About experience point', () => {
  it('is the 2nd What to expect item, byte-exact', () => {
    const { container } = r(<About />);
    expect(container.querySelectorAll('.about-points li')[1]?.textContent).toBe(
      'Our engineers bring more than 25 years of hands-on experience building, shipping and running production software, from .NET Framework systems to AI agents on Azure.',
    );
    expect(container.querySelectorAll('.about-points li')[1]?.textContent).toBe(EXPERIENCE_LINE);
  });
});

describe('Hero', () => {
  it('renders one h1, a section landmark and the hero logo', () => {
    const { container } = r(<Hero />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(container.querySelector('section')).not.toBeNull();
    expect(container.querySelector('img.hero-logo')).toHaveAttribute('width', '823');
    expect(container.querySelector('img.hero-logo')).toHaveAttribute('height', '543');
    expect(container.querySelector('img.hero-logo')).not.toHaveAttribute('fetchpriority');
  });

  it('has the exact H1, eyebrow, CTAs, capacity line and no stage chips or driver cards', () => {
    const { container } = r(<Hero />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Forward-deployed Azure and AI engineers, embedded with your team, shipping to production.',
    );
    expect(screen.getByText('Forward-deployed engineering (FDE) for businesses and ministries')).toBeInTheDocument();
    expect(container.querySelector('.hero-subtitle')?.textContent?.trim()).toBe(
      'We work inside your repos, standups and Azure tenant, in .NET, Python, Rust and TypeScript. We build and deploy, then hand everything over, and you own it.',
    );
    expect(screen.getByRole('link', { name: 'Tell us about your project' })).toHaveAttribute('href', '/contact');
    expect(screen.getByRole('link', { name: 'See pricing' })).toHaveAttribute('href', '/pricing');
    expect(screen.getByText(CAPACITY_LINE)).toBeInTheDocument();
    expect(container.querySelector('.hero-chip, .hero-proof-card')).toBeNull();
  });

  it('names both audiences and links each to its page', () => {
    r(<Hero />);
    expect(screen.getByRole('link', { name: 'businesses on Azure and Microsoft 365' })).toHaveAttribute('href', '/services');
    expect(screen.getByRole('link', { name: 'churches, ministries and faith-based nonprofits' })).toHaveAttribute(
      'href',
      '/for-ministries',
    );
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
    expect(container.querySelector('.section-kicker')?.textContent).toBe('Delivery process');
    const steps = Array.from(container.querySelectorAll('ol.process-grid > li'));
    expect(steps.map((s) => s.querySelector('h3')?.textContent)).toEqual([
      'Diagnose',
      'Build in your systems',
      'Ship to production',
      'Hand over',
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
