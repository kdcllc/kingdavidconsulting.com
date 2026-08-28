import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import Contact from './Contact';

const approvedInterests = [
  'Azure AI and agents',
  'Data readiness and governance',
  'Responsible AI and adoption',
  'Azure migration and modernization',
  '.NET modernization',
  'Azure cost optimization',
  'Microsoft Copilot',
  'Technology for ministries and nonprofits',
  'Not sure yet',
];

describe('Contact inquiry form', () => {
  it('renders the required inquiry fields, approved interests, and no-storage notice', () => {
    render(<Contact />);

    expect(screen.getByLabelText('Your name')).toBeRequired();
    expect(screen.getByLabelText('Work email')).toBeRequired();
    expect(screen.getByLabelText('Company')).toBeRequired();
    expect(screen.getByLabelText('What are you trying to do?')).toBeRequired();
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(approvedInterests);
    expect(screen.getByText(/details are not transmitted or stored/i)).toBeInTheDocument();
  });

  it('copies a populated email draft without making a network request', async () => {
    const user = userEvent.setup();
    const clipboardWrite = vi.fn().mockResolvedValue(undefined);
    const fetchMock = vi.fn();
    const xmlHttpRequestMock = vi.fn();
    vi.stubGlobal('navigator', { clipboard: { writeText: clipboardWrite } });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('XMLHttpRequest', xmlHttpRequestMock);

    render(<Contact />);
    await user.type(screen.getByLabelText('Your name'), 'Ada Lovelace');
    await user.type(screen.getByLabelText('Work email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Company'), 'Analytical Engines');
    await user.type(screen.getByLabelText('What are you trying to do?'), 'Plan a governed research assistant.');

    await user.click(screen.getByRole('button', { name: 'Copy my email draft' }));

    expect(clipboardWrite).toHaveBeenCalledOnce();
    expect(clipboardWrite.mock.calls[0][0]).toContain('To: info@kingdavidconsulting.com');
    expect(clipboardWrite.mock.calls[0][0]).toContain('Name: Ada Lovelace');
    expect(clipboardWrite.mock.calls[0][0]).toContain('Work email: ada@example.com');
    expect(clipboardWrite.mock.calls[0][0]).toContain('Company: Analytical Engines');
    expect(clipboardWrite.mock.calls[0][0]).toContain('Primary interest: Azure AI and agents');
    expect(clipboardWrite.mock.calls[0][0]).toContain('What I am trying to do: Plan a governed research assistant.');
    expect(screen.getByText(/email draft was copied/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(xmlHttpRequestMock).not.toHaveBeenCalled();
  });

  it('uses browser-native validation to prevent an invalid submission from copying an email draft', async () => {
    const user = userEvent.setup();
    const clipboardWrite = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText: clipboardWrite } });
    render(<Contact />);
    const form = screen.getByRole('button', { name: 'Copy my email draft' }).closest('form');

    expect(form).not.toBeNull();
    expect(form).not.toBeValid();
    await user.click(screen.getByRole('button', { name: 'Copy my email draft' }));

    expect(clipboardWrite).not.toHaveBeenCalled();
  });
});