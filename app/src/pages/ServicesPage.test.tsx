import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ServicesPage } from './ServicesPage';
import { defined } from '../test/defined';

const mapping: Record<string, string> = {
  '/azure-migration-modernization': 'Diagnostic Sprint',
  '/microsoft-copilot-consulting': 'Copilot Readiness Review',
  '/ai-agent-development-azure': 'Production Pilot',
  '/dotnet-modernization': 'Diagnostic Sprint',
  '/for-ministries': 'Diagnostic Sprint',
  '/azure-cost-optimization': 'Azure Cost Review',
};

describe('ServicesPage', () => {
  const setup = () =>
    render(
      <MemoryRouter>
        <ServicesPage />
      </MemoryRouter>,
    );

  it('renders 6 service cards, each with its entry offer', () => {
    setup();
    const cards = screen.getAllByRole('link', { name: /explore service/i });
    expect(cards).toHaveLength(6);
    for (const card of cards) {
      const href = card.getAttribute('href') ?? '';
      expect(within(card).getByText(/start with:/i).parentElement?.textContent).toContain(mapping[href]);
    }
  });

  it('links to the AI strategy roadmap and recommends the Diagnostic Sprint', () => {
    setup();
    expect(screen.getByRole('link', { name: 'Read our AI strategy roadmap' })).toHaveAttribute('href', '/ai-strategy-roadmap');
    expect(screen.getByRole('complementary', { name: 'Starting offer: Diagnostic Sprint' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('renders the new h1 and places the stack section after the last service card', () => {
    const { container } = setup();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Services for businesses and ministries on Azure and Microsoft, built and shipped by forward-deployed engineers in the language you run.',
    );
    const cards = screen.getAllByRole('link', { name: /explore service/i });
    const stack = container.querySelector('section#stack') as Element;
    expect(stack).not.toBeNull();
    expect(Boolean(defined(cards[cards.length - 1]).compareDocumentPosition(stack) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });
});
