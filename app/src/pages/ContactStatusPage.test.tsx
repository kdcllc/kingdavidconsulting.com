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
  it('renders the sent variant with links home and back to /contact, no fallback email', () => {
    renderPage('sent');
    expect(screen.getByRole('heading', { level: 1, name: STATUS.sent.title })).toBeInTheDocument();
    expect(screen.getByText(STATUS.sent.body)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Back to the contact form' })).toHaveAttribute('href', '/contact');
    expect(screen.queryByRole('link', { name: 'inquiries@kingdavidconsulting.com' })).toBeNull();
  });

  it('renders the error variant with the fallback email and both links', () => {
    renderPage('error');
    expect(screen.getByRole('heading', { level: 1, name: STATUS.error.title })).toBeInTheDocument();
    expect(screen.getByText(STATUS.error.body)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'inquiries@kingdavidconsulting.com' })).toHaveAttribute(
      'href',
      'mailto:inquiries@kingdavidconsulting.com',
    );
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Back to the contact form' })).toHaveAttribute('href', '/contact');
  });
});
