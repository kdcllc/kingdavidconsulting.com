import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { STATUS } from '../site/contactContract';
import ContactStatusPage from './ContactStatusPage';

const renderPage = (variant: 'sent' | 'error') =>
  render(
    <MemoryRouter>
      <ContactStatusPage variant={variant} />
    </MemoryRouter>,
  );

describe('ContactStatusPage', () => {
  it('renders the sent variant with links home and back to /contact, no email', () => {
    const { container } = renderPage('sent');
    expect(screen.getByRole('heading', { level: 1, name: STATUS.sent.title })).toBeInTheDocument();
    expect(screen.getByText(STATUS.sent.body)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Back to the contact form' })).toHaveAttribute('href', '/contact');
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it('renders the error variant with both links and no email', () => {
    const { container } = renderPage('error');
    expect(screen.getByRole('heading', { level: 1, name: STATUS.error.title })).toBeInTheDocument();
    expect(screen.getByText(STATUS.error.body)).toBeInTheDocument();
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(container.textContent).not.toMatch(/inquiries@/);
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Back to the contact form' })).toHaveAttribute('href', '/contact');
  });
});
