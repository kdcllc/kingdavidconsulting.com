import { render, screen } from '@testing-library/react';

import Contact from './Contact';
import { RESPONSE_PROMISE } from '../content/offers';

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

  it('states the response promise and 3 next steps', () => {
    const { container } = render(<Contact embed />);
    expect(container.textContent).toContain(RESPONSE_PROMISE);
    expect(screen.getByRole('heading', { name: 'What happens next' })).toBeInTheDocument();
    expect(container.querySelectorAll('ol.contact-steps > li')).toHaveLength(3);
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
