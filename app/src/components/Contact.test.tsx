import { render, screen } from '@testing-library/react';

import Contact from './Contact';

describe('Contact', () => {
  it.each([
    ['embed', true],
    ['inline', false],
  ])('%s variant renders the contact form, no email, no iframe and no phone', (_name, embed) => {
    const { container } = render(<Contact embed={embed} />);

    expect(container.querySelector('#contact')).not.toBeNull();
    expect(container.querySelector('form[action="/api/contact"]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('a[href^="tel:"]')).toBeNull();
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(container.textContent).not.toMatch(/inquiries@|by email/i);
    expect(screen.queryByText(/book a call/i)).toBeNull();
    expect(screen.queryByText(/pick a time/i)).toBeNull();
  });

  it('promises a reply in the copy', () => {
    render(<Contact embed />);
    expect(screen.getByText(/will reply/i)).toBeInTheDocument();
  });

  it('shows the decorative accent image only on the contact page variant', () => {
    const { container, unmount } = render(<Contact embed />);
    const img = container.querySelector('img.contact-accent');
    expect(img).toHaveAttribute('src', '/images/contact-accent.webp');
    expect(img).toHaveAttribute('alt', '');
    unmount();
    const inline = render(<Contact />);
    expect(inline.container.querySelector('img.contact-accent')).toBeNull();
  });
});
