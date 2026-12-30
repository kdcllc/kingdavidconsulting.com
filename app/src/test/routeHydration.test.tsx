import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from '../App';
import { render } from '../entry-server';
import { RouteHead } from '../utils/seo';

describe('route chunks and hydration', () => {
  it.each(['/', '/contact', '/agent-kit'])('hydrates the prerendered %s without errors', async (path) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]')));
    const errors = vi.spyOn(console, 'error');
    const recoverable = vi.fn();
    window.history.pushState({}, '', path);
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = render(path);
    const heading = container.querySelector('h1');

    const root = await act(async () =>
      hydrateRoot(
        container,
        <BrowserRouter>
          <RouteHead />
          <App />
        </BrowserRouter>,
        { onRecoverableError: recoverable },
      ),
    );

    expect(container.querySelector('h1')).toBe(heading);
    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    act(() => root.unmount());
    container.remove();
  });
});
