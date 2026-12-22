import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { driversForPath, stagesForPath } from '../content/roadmap';
import { STEWARDSHIP_RATE, getOffer } from '../content/offers';
import { FitList, OfferCallout, PageSection, PillarCTA, RoadmapFit, TwoColumnList } from './PageComponents';

const r = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('PageSection', () => {
  it('renders kicker, heading, optional description, id, class and children', () => {
    const { container } = r(
      <PageSection id="x" kicker="Kick" title="Sec title" description="Sec desc" className="extra">
        <p>child</p>
      </PageSection>,
    );
    const section = container.querySelector('section') as HTMLElement;
    expect(section).toHaveAttribute('id', 'x');
    expect(section).toHaveClass('pillar-section', 'extra');
    expect(screen.getByText('Kick')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Sec title' })).toBeInTheDocument();
    expect(screen.getByText('Sec desc')).toBeInTheDocument();
    expect(screen.getByText('child')).toBeInTheDocument();
  });

  it('omits the description paragraph when not given', () => {
    const { container } = r(
      <PageSection kicker="K" title="T">
        <span />
      </PageSection>,
    );
    expect(container.querySelector('.section-description')).toBeNull();
    expect(container.querySelector('section')?.className).toBe('pillar-section');
  });
});

describe('PillarCTA', () => {
  it('renders internal primary and external/mailto secondary actions', () => {
    r(
      <PillarCTA
        title="CTA"
        description="desc"
        primaryAction={{ label: 'Book', href: '/contact' }}
        secondaryAction={{ label: 'Mail', href: 'mailto:a@b.co?subject=x' }}
      />,
    );
    expect(screen.getByRole('heading', { level: 2, name: 'CTA' })).toBeInTheDocument();
    const book = screen.getByRole('link', { name: 'Book' });
    expect(book).toHaveAttribute('href', '/contact');
    expect(book).toHaveClass('cta-button');
    const mail = screen.getByRole('link', { name: 'Mail' });
    expect(mail).toHaveAttribute('href', 'mailto:a@b.co?subject=x');
    expect(mail).toHaveClass('secondary-button');
    expect(mail).not.toHaveAttribute('target');
  });

  it('opens http and https links in a new tab; works without a secondary action', () => {
    r(<PillarCTA title="t" description="d" primaryAction={{ label: 'Ext', href: 'http://example.com' }} />);
    expect(screen.getByRole('link', { name: /^Ext\s*\(opens in a new tab\)$/ })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: /^Ext\s*\(opens in a new tab\)$/ })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
});

describe('TwoColumnList', () => {
  it('renders both titled lists with their items', () => {
    r(<TwoColumnList leftTitle="L" rightTitle="R" leftItems={['a', 'b']} rightItems={['c']} />);
    const left = screen.getByRole('heading', { name: 'L' }).closest('article') as HTMLElement;
    const right = screen.getByRole('heading', { name: 'R' }).closest('article') as HTMLElement;
    expect(
      within(left)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['a', 'b']);
    expect(
      within(right)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['c']);
  });
});

describe('RoadmapFit', () => {
  it('renders stage and driver tags for a service path plus a roadmap link', () => {
    const path = '/azure-cost-optimization';
    r(<RoadmapFit path={path} />);
    const tags = screen.getAllByRole('listitem').map((li) => li.textContent);
    for (const s of stagesForPath(path)) expect(tags).toContain(s.name);
    for (const d of driversForPath(path)) expect(tags).toContain(d.name);
    expect(tags).toHaveLength(stagesForPath(path).length + driversForPath(path).length);
    expect(screen.getByRole('link', { name: 'See the AI strategy roadmap' })).toHaveAttribute('href', '/ai-strategy-roadmap');
    expect(screen.getByLabelText('Where this service fits on the AI strategy roadmap')).toBeInTheDocument();
  });

  it('renders nothing for a path with no stages or drivers', () => {
    const { container } = r(<RoadmapFit path="/not-a-service" />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('FitList', () => {
  it('renders both labelled lists with their items', () => {
    r(<FitList forYou={['a', 'b']} notForYou={['c']} />);
    const yes = screen.getByRole('heading', { name: 'This is a fit if' }).closest('article') as HTMLElement;
    const no = screen.getByRole('heading', { name: 'Probably not a fit if' }).closest('article') as HTMLElement;
    expect(
      within(yes)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['a', 'b']);
    expect(
      within(no)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['c']);
  });
});

describe('OfferCallout', () => {
  it('renders the offer name, price, duration and a /pricing#id link', () => {
    r(<OfferCallout offerId="production-pilot" />);
    const offer = getOffer('production-pilot');
    expect(screen.getByRole('heading', { name: offer.name })).toBeInTheDocument();
    expect(screen.getByText(offer.startingPrice)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(offer.duration))).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/pricing#production-pilot');
  });

  it('shows the stewardship rate only when nonprofit is set', () => {
    const { unmount } = r(<OfferCallout offerId="advisory" />);
    expect(screen.queryByText(STEWARDSHIP_RATE)).toBeNull();
    unmount();
    r(<OfferCallout offerId="advisory" nonprofit={false} />);
    expect(screen.queryByText(STEWARDSHIP_RATE)).toBeNull();
    cleanup();
    r(<OfferCallout offerId="advisory" nonprofit />);
    expect(screen.getByText(STEWARDSHIP_RATE)).toBeInTheDocument();
  });
});
