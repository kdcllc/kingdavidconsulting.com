import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clientLogos } from '../content/clientLogos';
import { defined } from '../test/defined';
import Clients from './Clients';

describe('Clients', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders every logo on the first render without fetching', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    render(<Clients />);

    expect(screen.getByRole('heading', { level: 2, name: /previous client engagements/i })).toBeInTheDocument();
    expect(screen.getByText('Logos from previous client engagements and related delivery experience.')).toBeInTheDocument();
    expect(clientLogos.length).toBeGreaterThan(0);
    for (const logo of clientLogos) {
      const img = screen.getByRole('img', { name: logo.alt });
      expect(img).toHaveAttribute('src', logo.src);
      expect(img).toHaveAttribute('width', String(logo.width));
      expect(img).toHaveAttribute('height', String(logo.height));
      expect(img).toHaveAttribute('loading', 'lazy');
    }
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(document.querySelector('.clients-error')).toBeNull();
    expect(document.querySelector('section.clients')).toHaveAttribute('id', 'clients');
  });

  it('marks the logo grid as a list with an explicit role', () => {
    render(<Clients />);
    const list = screen.getByRole('list', { name: 'Client logos' });
    expect(list.tagName).toBe('UL');
    expect(list).toHaveAttribute('role', 'list');
    expect(list).toHaveClass('clients-grid');
    expect(within(list).getAllByRole('listitem')).toHaveLength(clientLogos.length);
    expect(within(defined(within(list).getAllByRole('listitem')[0])).getByRole('img')).toBeInTheDocument();
  });
});
