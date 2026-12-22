import { render, screen } from '@testing-library/react';
import OperatingRules from './OperatingRules';
import { OPERATING_RULES_HEADING, operatingRules } from '../content/stack';
import { defined } from '../test/defined';

describe('OperatingRules', () => {
  it('renders the section with the exact heading', () => {
    const { container } = render(<OperatingRules />);
    expect(container.querySelector('section#how-we-work')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'How we work' })).toBeInTheDocument();
    expect(OPERATING_RULES_HEADING).toBe('How we work');
  });

  it('renders all four rules, titles and details, in order', () => {
    const { container } = render(<OperatingRules />);
    expect(operatingRules).toHaveLength(4);
    const items = Array.from(container.querySelectorAll('li'));
    expect(items).toHaveLength(4);
    operatingRules.forEach((rule, i) => {
      expect(defined(items[i]).querySelector('h3')?.textContent).toBe(rule.title);
      expect(defined(items[i]).querySelector('p')?.textContent).toBe(rule.detail);
    });
    expect(items.map((li) => li.querySelector('h3')?.textContent)).toEqual([
      'Embedded with real access',
      'Own a measured outcome',
      'Working software early',
      'Reusable IP you keep',
    ]);
  });
});
