import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import StackSection from './StackSection';
import { HomePage } from '../pages/HomePage';
import { AI_STACK_LINE, PLATFORM_LABEL, STACK_HEADING, STACK_INTRO, languages } from '../content/stack';
import { defined } from '../test/defined';

describe('StackSection', () => {
  it('renders the kicker, heading, intro and AI line from stack.ts', () => {
    const { container } = render(<StackSection />);
    expect(container.querySelector('section#stack')).not.toBeNull();
    expect(screen.getByText(PLATFORM_LABEL)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: STACK_HEADING })).toBeInTheDocument();
    expect(screen.getByText(STACK_INTRO)).toBeInTheDocument();
    expect(screen.getByText(AI_STACK_LINE)).toBeInTheDocument();
  });

  it('renders all four languages in order with what each is used for', () => {
    render(<StackSection />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(languages.length);
    languages.forEach((language, i) => {
      expect(within(defined(items[i])).getByRole('heading', { name: language.name })).toBeInTheDocument();
      expect(within(defined(items[i])).getByText(language.usedFor)).toBeInTheDocument();
    });
  });

  it('renders the heading as h3 when headingLevel is 3', () => {
    render(<StackSection headingLevel={3} />);
    expect(screen.getByRole('heading', { level: 3, name: STACK_HEADING })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('sits after the services section and before the delivery process on the home page', () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }));
    const { container } = render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    const before = screen.getByRole('heading', { level: 2, name: /do we solve your problem/i });
    const stack = container.querySelector('section#stack') as Element;
    const after = screen.getByRole('heading', { level: 2, name: 'How embedded engineering works' });
    expect(stack).not.toBeNull();
    expect(Boolean(before.compareDocumentPosition(stack) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(Boolean(stack.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });
});
