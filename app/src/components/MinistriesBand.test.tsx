import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MinistriesBand from './MinistriesBand';
import { STEWARDSHIP_RATE } from '../content/offers';

describe('MinistriesBand', () => {
  it('shows the stewardship rate and links to /for-ministries', () => {
    render(<MemoryRouter><MinistriesBand /></MemoryRouter>);
    expect(screen.getByText(STEWARDSHIP_RATE)).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/for-ministries');
    expect(screen.getByRole('heading', { level: 2, name: /stewardship/i })).toBeInTheDocument();
  });
});
