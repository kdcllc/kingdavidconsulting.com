import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ActionLink from './ActionLink';

const r = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('ActionLink', () => {
  it('renders an internal path as a router link with the primary variant by default', () => {
    r(<ActionLink href="/contact" label="Go" />);
    const link = screen.getByRole('link', { name: 'Go' });
    expect(link).toHaveAttribute('href', '/contact');
    expect(link).toHaveClass('cta-button');
    expect(link).not.toHaveClass('secondary-button');
    expect(link).not.toHaveAttribute('target');
  });

  it('uses the secondary classes and appends a custom className', () => {
    r(<ActionLink href="/x" label="Two" variant="secondary" className="extra" />);
    expect(screen.getByRole('link', { name: 'Two' })).toHaveClass('secondary-button', 'extra');
  });

  it('opens http and https links in a new tab and announces it', () => {
    r(
      <>
        <ActionLink href="https://example.com" label="Secure" />
        <ActionLink href="http://example.com" label="Plain" />
      </>,
    );
    for (const name of ['Secure', 'Plain']) {
      const link = screen.getByRole('link', { name: new RegExp(`^${name}\\s*\\(opens in a new tab\\)$`) });
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('treats a relative href with external set as a new-tab link', () => {
    r(<ActionLink href="/files/x.pdf" label="File" external />);
    const link = screen.getByRole('link', { name: /^File\s*\(opens in a new tab\)$/ });
    expect(link).toHaveAttribute('href', '/files/x.pdf');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.querySelector('.visually-hidden')).toHaveTextContent('(opens in a new tab)');
  });

  it('renders mailto and tel as plain anchors without target or new-tab text', () => {
    r(
      <>
        <ActionLink href="mailto:a@b.co" label="Mail" />
        <ActionLink href="tel:+15555550100" label="Call" />
      </>,
    );
    for (const name of ['Mail', 'Call']) {
      const link = screen.getByRole('link', { name });
      expect(link).not.toHaveAttribute('target');
      expect(link).not.toHaveAttribute('rel');
    }
  });
});
