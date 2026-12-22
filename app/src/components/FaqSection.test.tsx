import { render, screen } from '@testing-library/react';
import { faqsByPath } from '../content/faqs';
import FaqSection from './FaqSection';
import { defined } from '../test/defined';

describe('FaqSection', () => {
  it('renders nothing for undefined or empty faqs', () => {
    const a = render(<FaqSection />);
    expect(a.container).toBeEmptyDOMElement();
    const b = render(<FaqSection faqs={[]} />);
    expect(b.container).toBeEmptyDOMElement();
  });

  it('renders a default heading and every question/answer from content/faqs', () => {
    const faqs = defined(faqsByPath['/contact']);
    const { container } = render(<FaqSection faqs={faqs} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Frequently asked questions' })).toBeInTheDocument();
    const items = container.querySelectorAll('details');
    expect(items).toHaveLength(faqs.length);
    faqs.forEach((faq, i) => {
      expect(defined(items[i]).querySelector('summary')).toHaveTextContent(faq.question);
      expect(defined(items[i]).querySelector('p')).toHaveTextContent(faq.answer);
      expect(defined(items[i])).toHaveAttribute('open');
    });
  });

  it.each(['/pricing', '/work'])('renders every FAQ for %s', (path) => {
    const faqs = defined(faqsByPath[path]);
    const { container } = render(<FaqSection faqs={faqs} />);
    const items = container.querySelectorAll('details');
    expect(items).toHaveLength(faqs.length);
    faqs.forEach((faq, i) => {
      expect(defined(items[i]).querySelector('summary')).toHaveTextContent(faq.question);
      expect(defined(items[i]).querySelector('p')).toHaveTextContent(faq.answer);
    });
  });

  it('uses a custom heading', () => {
    render(<FaqSection heading="Questions" faqs={[{ question: 'Q?', answer: 'A.' }]} />);
    expect(screen.getByRole('heading', { name: 'Questions' })).toBeInTheDocument();
    expect(screen.getByText('Q?')).toBeInTheDocument();
  });
});
