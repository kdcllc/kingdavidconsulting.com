import { render, screen } from '@testing-library/react';
import Outcomes from './Outcomes';

const sample = {
  id: 'x',
  client: 'A regional retailer',
  challenge: 'Slow reporting',
  work: 'Rebuilt the pipeline',
  result: 'Reports in minutes',
  quote: { text: 'It works.', role: 'VP Engineering' },
};

describe('Outcomes', () => {
  it('renders nothing for the default (empty) data', () => {
    const { container } = render(<Outcomes />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing for an explicit empty list', () => {
    const { container } = render(<Outcomes items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders each field and the quote role', () => {
    render(<Outcomes items={[sample]} />);
    expect(screen.getByRole('heading', { level: 3, name: sample.client })).toBeInTheDocument();
    expect(screen.getByText(/Slow reporting/)).toBeInTheDocument();
    expect(screen.getByText(/Rebuilt the pipeline/)).toBeInTheDocument();
    expect(screen.getByText(/Reports in minutes/)).toBeInTheDocument();
    expect(screen.getByText('It works.')).toBeInTheDocument();
    expect(screen.getByText('VP Engineering')).toBeInTheDocument();
  });

  it('omits the quote when absent', () => {
    const { id, client, challenge, work, result } = sample;
    const noQuote = { id, client, challenge, work, result };
    render(<Outcomes items={[noQuote]} />);
    expect(document.querySelector('blockquote')).toBeNull();
  });
});
