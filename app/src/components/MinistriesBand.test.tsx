import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MinistriesBand from './MinistriesBand';
import { STEWARDSHIP_RATE } from '../content/offers';

const LINKS = [
  { name: 'ElijahNet', url: 'https://elijahnet.net/', scope: 'Ebooks and back-end systems' },
  {
    name: 'Word of Messiah Ministries',
    url: 'https://wordofmessiah.org/',
    scope: "Ebooks, and a Microsoft 365 setup under Microsoft's nonprofit licensing",
  },
  { name: 'Chavah Messianic Radio', url: 'https://messianicradio.com/', scope: 'Web app development' },
];

describe('MinistriesBand', () => {
  it('shows the stewardship rate and links to /for-ministries', () => {
    render(
      <MemoryRouter>
        <MinistriesBand />
      </MemoryRouter>,
    );
    expect(screen.getByText(STEWARDSHIP_RATE)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Technology for ministries and nonprofits' })).toHaveAttribute('href', '/for-ministries');
    expect(screen.getByRole('heading', { level: 2, name: /stewardship/i })).toBeInTheDocument();
  });

  it('links the grants sentence to Microsoft for Nonprofits in a new tab', () => {
    render(
      <MemoryRouter>
        <MinistriesBand />
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: /Microsoft for Nonprofits\s*\(opens in a new tab\)/ });
    expect(link).toHaveAttribute('href', 'https://www.microsoft.com/en-us/nonprofits');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link.querySelector('.visually-hidden')).toHaveTextContent('(opens in a new tab)');
  });

  it('shows the three ministry links and their scopes', () => {
    const { container } = render(
      <MemoryRouter>
        <MinistriesBand />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Ministries we have served' })).toBeInTheDocument();
    for (const m of LINKS) {
      const link = screen.getByRole('link', { name: new RegExp(m.name) });
      expect(link).toHaveAttribute('href', m.url);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(container.textContent).toContain(m.scope);
    }
  });
});
