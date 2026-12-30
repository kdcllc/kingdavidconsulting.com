import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ContactPage from './ContactPage';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ContactPage', () => {
  it('has the H1 "Contact us about what you need built."', () => {
    // The embedded form fetches a challenge on mount; keep it pending so nothing hits the network.
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    render(
      <MemoryRouter>
        <ContactPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Contact us about what you need built.');
  });
});
