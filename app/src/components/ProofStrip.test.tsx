import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProofStrip from './ProofStrip';
import { ossProjects } from '../content/proof';

describe('ProofStrip', () => {
  it('omits the open-source item when there is no project', () => {
    const removed = ossProjects.splice(0);
    try {
      render(
        <MemoryRouter>
          <ProofStrip />
        </MemoryRouter>,
      );
      expect(screen.queryByText('Open-source agent skills')).toBeNull();
      expect(screen.getAllByRole('listitem')).toHaveLength(3);
    } finally {
      ossProjects.push(...removed);
    }
  });

  it('has exactly the four proof links', () => {
    render(
      <MemoryRouter>
        <ProofStrip />
      </MemoryRouter>,
    );
    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      'https://github.com/kdcllc/skills',
      '/work#clients',
      '/pricing',
      '/pricing#terms',
    ]);
    expect(screen.getByRole('link', { name: /Open-source agent skills.*opens in a new tab/i })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: /Open-source agent skills/i })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('link', { name: 'Client experience' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Published pricing' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'You own the code' })).toBeInTheDocument();
  });
});
