import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AboutPage } from './AboutPage';

describe('AboutPage', () => {
  const setup = () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }));
    return render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>,
    );
  };

  it('has one h1', () => {
    setup();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('uses no first-person singular', () => {
    const { container } = setup();
    expect(container.textContent).not.toMatch(/\b(I|my)\b/);
  });

  it('renders the operating rules directly before the delivery process', () => {
    const { container } = setup();
    const rules = container.querySelector('#how-we-work');
    const process = container.querySelector('#approach');
    expect(rules).not.toBeNull();
    expect(process).not.toBeNull();
    expect(rules!.nextElementSibling).toBe(process);
  });

  it('links to /work', () => {
    const { container } = setup();
    expect(container.querySelector('a[href="/work"]')).not.toBeNull();
  });
});
