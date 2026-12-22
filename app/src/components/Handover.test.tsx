import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Handover from './Handover';

describe('Handover', () => {
  const setup = () =>
    render(
      <MemoryRouter>
        <Handover />
      </MemoryRouter>,
    );

  it('is the #handover section with the h2', () => {
    const { container } = setup();
    expect(container.querySelector('section')).toHaveAttribute('id', 'handover');
    expect(screen.getByRole('heading', { level: 2, name: 'What you can inspect after an engagement' })).toBeInTheDocument();
  });

  it('lists exactly the four confirmed handover items', () => {
    setup();
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent(/your repos and your Azure\/Microsoft 365 tenant.*once invoices are paid/);
    expect(items[1]).toHaveTextContent(/runbooks/i);
    expect(items[2]).toHaveTextContent(/architecture decision records/i);
    expect(items[3]).toHaveTextContent(/handover session/i);
  });

  it('restates no other commitment', () => {
    const { container } = setup();
    expect(container.textContent).not.toMatch(/demo|weekly|30 days|resell|referral|Diagnose|case stud/i);
  });
});
