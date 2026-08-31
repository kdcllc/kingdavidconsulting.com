import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { vi } from 'vitest';
import Contact from './Contact';

const renderWithRouter = (component: React.ReactElement) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('Contact inquiry form', () => {
  it('renders the required inquiry fields and the spam challenge', () => {
    renderWithRouter(<Contact />);

    expect(screen.getByLabelText('Your name')).toBeRequired();
    expect(screen.getByLabelText('Work email')).toBeRequired();
    expect(screen.getByLabelText('Phone')).toBeRequired();
    expect(screen.getByLabelText('Company')).toBeRequired();
    expect(screen.getByLabelText('Inquiry topic')).toBeRequired();
    expect(screen.getByLabelText('What are you trying to do?')).toBeRequired();
    expect(screen.getByText(/What is/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send my inquiry/i })).toBeInTheDocument();
  });

  it('submits a valid inquiry to the API and shows a success state', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, message: 'Thanks for your inquiry.' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithRouter(<Contact />);
    await user.type(screen.getByLabelText('Your name'), 'Ada Lovelace');
    await user.type(screen.getByLabelText('Work email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Phone'), '555-0100');
    await user.type(screen.getByLabelText('Company'), 'Analytical Engines');
    await user.type(screen.getByLabelText('What are you trying to do?'), 'Plan a governed research assistant.');

    const challengeValue = screen.getByText(/What is/i).textContent ?? '';
    const match = challengeValue.match(/(\d+)\s*\+\s*(\d+)/i);
    expect(match).not.toBeNull();
    const a = Number(match?.[1]);
    const b = Number(match?.[2]);
    await user.type(screen.getByLabelText('Spam check answer'), String(a + b));

    await user.click(screen.getByRole('button', { name: /send my inquiry/i }));

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toBe('/api/contact');
    expect(screen.getByText(/thanks for your inquiry/i)).toBeInTheDocument();
  });

  it('blocks an invalid submission without calling the API', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    renderWithRouter(<Contact />);
    const submitButton = screen.getByRole('button', { name: /send my inquiry/i });

    expect(submitButton).toBeInTheDocument();
    await user.click(submitButton);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});