import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import Clients from './Clients';

const logos = [
  { name: 'a', alt: 'Acme Corp', src: '/images/clients-logos/a.png', width: 100, height: 50, aspect: 2 },
  { name: 'b', alt: 'Beta Inc', src: '/images/clients-logos/b.png', width: 80, height: 80, aspect: 1 },
];

describe('Clients', () => {
  it('fetches the logo manifest with no-cache and renders each logo', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(logos), { status: 200 }),
    );
    render(<Clients />);

    expect(screen.getByRole('heading', { level: 2, name: /trusted the work/i })).toBeInTheDocument();
    const acme = await screen.findByRole('img', { name: 'Acme Corp' });
    expect(acme).toHaveAttribute('src', '/images/clients-logos/a.png');
    expect(acme).toHaveAttribute('width', '100');
    expect(acme).toHaveAttribute('loading', 'lazy');
    expect(screen.getByRole('img', { name: 'Beta Inc' })).toHaveAttribute('src', '/images/clients-logos/b.png');
    expect(fetchSpy).toHaveBeenCalledWith('/images/clients-logos/logos.json', { cache: 'no-cache' });
    expect(document.querySelector('.clients-error')).toBeNull();
  });

  it('renders an empty grid for an empty manifest', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }));
    render(<Clients />);
    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryAllByRole('img')).toHaveLength(0));
    expect(document.querySelector('.clients-error')).toBeNull();
  });

  it('shows the HTTP status when the manifest request fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('nope', { status: 404 }));
    render(<Clients />);
    expect(await screen.findByText('Failed to load logos manifest: 404')).toHaveClass('clients-error');
    expect(screen.queryAllByRole('img')).toHaveLength(0);
  });

  it('shows the error message when fetch rejects', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network down'));
    render(<Clients />);
    expect(await screen.findByText('network down')).toBeInTheDocument();
  });

  it('shows a generic message when a non-Error is thrown', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue('boom');
    render(<Clients />);
    expect(await screen.findByText('Unable to load client logos')).toBeInTheDocument();
  });

  it('ignores a response that arrives after unmount', async () => {
    let resolve!: (r: Response) => void;
    vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise<Response>((r) => { resolve = r; }));
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = render(<Clients />);
    unmount();
    resolve(new Response(JSON.stringify(logos), { status: 200 }));
    await new Promise((r) => setTimeout(r, 0));
    expect(errSpy).not.toHaveBeenCalled();
  });
});
