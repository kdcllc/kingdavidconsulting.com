import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PageHero from './PageHero';

const base = { eyebrow: 'Eyebrow', title: 'Hero title', description: 'Hero description' };

describe('PageHero', () => {
  it('renders eyebrow, h1 and description without an actions block when no actions are given', () => {
    const { container } = render(
      <MemoryRouter>
        <PageHero {...base} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Hero title' })).toBeInTheDocument();
    expect(screen.getByText('Eyebrow')).toBeInTheDocument();
    expect(screen.getByText('Hero description')).toBeInTheDocument();
    expect(container.querySelector('.hero-actions')).toBeNull();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });

  it('renders internal, external and mailto actions with correct attributes', () => {
    render(
      <MemoryRouter>
        <PageHero
          {...base}
          primaryAction={{ label: 'Go', href: '/contact' }}
          secondaryAction={{ label: 'Mail', href: 'mailto:x@y.zz', variant: 'secondary' }}
        />
      </MemoryRouter>,
    );
    const go = screen.getByRole('link', { name: 'Go' });
    expect(go).toHaveAttribute('href', '/contact');
    expect(go).toHaveClass('cta-button');
    const mail = screen.getByRole('link', { name: 'Mail' });
    expect(mail).toHaveAttribute('href', 'mailto:x@y.zz');
    expect(mail).toHaveClass('secondary-button');
    expect(mail).not.toHaveAttribute('target');
  });

  it('opens external https links in a new tab', () => {
    render(
      <MemoryRouter>
        <PageHero {...base} primaryAction={{ label: 'Out', href: 'https://example.com' }} />
      </MemoryRouter>,
    );
    const out = screen.getByRole('link', { name: /^Out\s*\(opens in a new tab\)$/ });
    expect(out).toHaveAttribute('target', '_blank');
    expect(out).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('treats external flag on a relative href as external', () => {
    render(
      <MemoryRouter>
        <PageHero {...base} primaryAction={{ label: 'File', href: '/a.pdf', external: true }} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /^File\s*\(opens in a new tab\)$/ })).toHaveAttribute('target', '_blank');
  });

  it('adds a decorative background image only when image is given', () => {
    const { container, rerender } = render(
      <MemoryRouter>
        <PageHero {...base} />
      </MemoryRouter>,
    );
    const plain = container.querySelector('section')!;
    expect(plain).not.toHaveClass('page-hero--image');
    expect(plain.getAttribute('style')).toBeNull();

    rerender(
      <MemoryRouter>
        <PageHero {...base} image="/images/services/x.webp" />
      </MemoryRouter>,
    );
    const withImage = container.querySelector('section')!;
    expect(withImage).toHaveClass('page-hero', 'page-hero--image');
    expect(withImage.style.getPropertyValue('--page-hero-image')).toBe("url('/images/services/x.webp')");
  });
});
