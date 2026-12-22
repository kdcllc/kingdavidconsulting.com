import { render, screen } from '@testing-library/react';
import MinistriesServed from './MinistriesServed';
import { defined } from '../test/defined';

const M = [
  { name: 'ElijahNet', url: 'https://elijahnet.net/', scope: 'Ebooks and back-end systems' },
  {
    name: 'Word of Messiah Ministries',
    url: 'https://wordofmessiah.org/',
    scope: "Ebooks, and a Microsoft 365 setup under Microsoft's nonprofit licensing",
  },
  { name: 'Chavah Messianic Radio', url: 'https://messianicradio.com/', scope: 'Web app development' },
];
const HEADING = 'Ministries we have served';
const INTRO =
  "A few of the ministries we have built for and supported. They are examples, not the limit: we bring the same embedded engineering to any ministry, from websites and apps to Microsoft 365, Azure and AI. Each name links to the ministry's own site.";

const checkLinks = () => {
  const links = screen.getAllByRole('link');
  expect(links).toHaveLength(3);
  links.forEach((link, i) => {
    expect(link).toHaveAttribute('href', defined(M[i]).url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveTextContent(`${defined(M[i]).name} (opens in a new tab)`);
    expect(link.querySelector('.visually-hidden')).toHaveTextContent('(opens in a new tab)');
  });
};

describe('MinistriesServed full', () => {
  it('renders section, kicker, h2, intro and entries in order', () => {
    const { container } = render(<MinistriesServed />);
    const section = container.querySelector('section#ministries-served');
    expect(section).toHaveAttribute('aria-labelledby', 'ministries-served-heading');
    expect(section?.querySelector('.container')).not.toBeNull();
    expect(section?.querySelector('.section-kicker')).toHaveTextContent('Ministry work');
    const h = screen.getByRole('heading', { level: 2, name: HEADING });
    expect(h).toHaveAttribute('id', 'ministries-served-heading');
    expect(h).toHaveClass('section-title', 'section-title--left');
    expect(container.textContent?.split(HEADING).length).toBe(2);
    expect(screen.getByText(INTRO)).toBeInTheDocument();
    checkLinks();
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);
    items.forEach((li, i) => {
      expect(li).toHaveTextContent(defined(M[i]).name);
      expect(li.querySelector('p')?.textContent).toBe(`What we did: ${defined(M[i]).scope}`);
    });
  });

  it('honours headingLevel 3', () => {
    render(<MinistriesServed headingLevel={3} />);
    expect(screen.getByRole('heading', { level: 3, name: HEADING })).toBeInTheDocument();
  });
});

describe('MinistriesServed compact', () => {
  it('renders no section, no kicker, no intro, and name — scope entries in order', () => {
    const { container } = render(<MinistriesServed variant="compact" headingLevel={3} />);
    expect(container.querySelector('section')).toBeNull();
    expect(container.querySelector('.ministries-served.ministries-served--compact')).not.toBeNull();
    expect(container.querySelector('.section-kicker')).toBeNull();
    expect(container.textContent).not.toContain('Ministry work');
    expect(container.textContent).not.toContain('A few of the ministries');
    const compactHeading = screen.getByRole('heading', { level: 3, name: HEADING });
    expect(compactHeading).not.toHaveClass('section-title');
    expect(container.textContent?.split(HEADING).length).toBe(2);
    checkLinks();
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);
    items.forEach((li, i) => {
      expect(li.textContent).toBe(`${defined(M[i]).name} (opens in a new tab) — ${defined(M[i]).scope}`);
    });
  });
});
