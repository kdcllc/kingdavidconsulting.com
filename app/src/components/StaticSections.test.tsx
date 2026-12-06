import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readinessStages, valueDrivers } from '../content/roadmap';
import About from './About';
import CaseStudies from './CaseStudies';
import DeliveryProcess from './DeliveryProcess';
import Hero from './Hero';
import Projects from './Projects';

const r = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('About', () => {
  it('renders the practice heading and trust points', () => {
    const { container } = r(<About />);
    expect(container.querySelector('section#about')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: /Practical enough to guide adoption/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Why clients choose this work' })).toBeInTheDocument();
    expect(container.querySelectorAll('.about-points li')).toHaveLength(4);
  });
});

describe('Hero', () => {
  it('has the h1, CTA links and a chip per readiness stage', () => {
    const { container } = r(<Hero />);
    expect(screen.getByRole('heading', { level: 1, name: /Know your AI readiness stage/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start a strategy conversation' })).toHaveAttribute('href', '/contact');
    expect(screen.getByRole('link', { name: 'Explore the AI strategy roadmap' })).toHaveAttribute('href', '/ai-strategy-roadmap');
    const chipList = screen.getByRole('list', { name: 'Readiness stages' });
    expect(chipList.tagName).toBe('UL');
    expect(chipList).toHaveClass('hero-chip-row');
    const chips = within(chipList).getAllByRole('listitem');
    expect(chips.map((c) => c.textContent)).toEqual(readinessStages.map((s) => s.name));
    expect(container.querySelector('img.hero-logo')).toHaveAttribute('width', '823');
    expect(container.querySelector('img.hero-logo')).toHaveAttribute('height', '543');
    expect(container.querySelector('img.hero-logo')).toHaveAttribute('fetchpriority', 'high');
    const cards = container.querySelectorAll('.hero-proof-card h2');
    expect([...cards].map((c) => c.textContent)).toEqual(valueDrivers.slice(0, 3).map((d) => d.name));
  });
});

describe('DeliveryProcess', () => {
  it('renders one numbered article per readiness stage with outcomes', () => {
    const { container } = r(<DeliveryProcess />);
    expect(container.querySelector('section#approach')).not.toBeNull();
    const steps = container.querySelectorAll('article.process-step');
    expect(steps).toHaveLength(readinessStages.length);
    readinessStages.forEach((stage, i) => {
      expect(within(steps[i] as HTMLElement).getByRole('heading', { level: 3, name: stage.name })).toBeInTheDocument();
      expect(steps[i]).toHaveTextContent(`Stage ${i + 1}`);
      expect(steps[i]).toHaveTextContent(stage.howWeHelp);
      expect(steps[i].querySelectorAll('li').length).toBe(3);
    });
  });
});

describe('CaseStudies', () => {
  it('renders pattern cards each linking to /contact', () => {
    const { container } = r(<CaseStudies />);
    expect(screen.getByRole('heading', { level: 2, name: /decisions that keep AI work grounded/ })).toBeInTheDocument();
    const cards = container.querySelectorAll('article.case-study-card');
    expect(cards.length).toBeGreaterThan(0);
    const ctas = screen.getAllByRole('link', { name: 'Start a use-case review' });
    expect(ctas).toHaveLength(cards.length);
    ctas.forEach((a) => expect(a).toHaveAttribute('href', '/contact'));
    cards.forEach((c) => {
      expect(c.querySelector('h3')?.textContent).toBeTruthy();
      expect(c.querySelectorAll('.case-study-tag').length).toBeGreaterThan(0);
      expect(c).toHaveTextContent(/Based on:/);
      expect(c.querySelector('.case-study-icon')).toHaveAttribute('aria-hidden', 'true');
    });
  });
});

describe('Projects', () => {
  it('renders three delivery examples with highlights and tech badges', () => {
    const { container } = r(<Projects />);
    expect(container.querySelector('section#projects')).not.toBeNull();
    const cards = container.querySelectorAll('article.project-card');
    expect(cards).toHaveLength(3);
    expect(screen.getByRole('heading', { level: 3, name: 'Data readiness' })).toBeInTheDocument();
    cards.forEach((c) => {
      expect(c.querySelectorAll('.project-highlights li')).toHaveLength(3);
      expect(c.querySelectorAll('.tech-badge')).toHaveLength(4);
      expect(c.querySelector('.github-link')).toBeNull();
    });
  });
});
