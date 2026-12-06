import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CtaSection from './CtaSection';

const renderCta = (props: Partial<React.ComponentProps<typeof CtaSection>> = {}) =>
  render(
    <MemoryRouter>
      <CtaSection title="Title here" description="Desc here" primaryAction={{ label: 'Primary', href: '/contact' }} {...props} />
    </MemoryRouter>,
  );

describe('CtaSection', () => {
  it('renders heading, description and an internal primary link', () => {
    const { container } = renderCta();
    expect(screen.getByRole('heading', { level: 2, name: 'Title here' })).toBeInTheDocument();
    expect(screen.getByText('Desc here')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Primary' });
    expect(link).toHaveAttribute('href', '/contact');
    expect(link).toHaveClass('cta-button');
    expect(link).not.toHaveAttribute('target');
    expect(container.querySelector('section')).toHaveClass('cta-band--dark');
  });

  it('applies the light variant and secondary styling', () => {
    const { container } = renderCta({
      variant: 'light',
      secondaryAction: { label: 'Second', href: '/ai-strategy-roadmap', variant: 'secondary' },
    });
    expect(container.querySelector('section')).toHaveClass('cta-band--light');
    expect(screen.getByRole('link', { name: 'Second' })).toHaveClass('secondary-button');
    expect(screen.getByRole('link', { name: 'Second' })).toHaveAttribute('href', '/ai-strategy-roadmap');
  });

  it('opens http(s) and external links in a new tab, mailto without target', () => {
    renderCta({
      primaryAction: { label: 'Ext', href: 'https://example.com/x' },
      secondaryAction: { label: 'Mail', href: 'mailto:a@b.co' },
    });
    const ext = screen.getByRole('link', { name: /^Ext\s*\(opens in a new tab\)$/ });
    expect(ext).toHaveAttribute('target', '_blank');
    expect(ext).toHaveAttribute('rel', 'noopener noreferrer');
    const mail = screen.getByRole('link', { name: 'Mail' });
    expect(mail).toHaveAttribute('href', 'mailto:a@b.co');
    expect(mail).not.toHaveAttribute('target');
    expect(mail).not.toHaveAttribute('rel');
  });

  it('treats a flagged external relative href as external', () => {
    renderCta({ primaryAction: { label: 'Flag', href: '/files/x.pdf', external: true } });
    expect(screen.getByRole('link', { name: /^Flag\s*\(opens in a new tab\)$/ })).toHaveAttribute('target', '_blank');
  });
});
