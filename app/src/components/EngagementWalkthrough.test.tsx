import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { engagements } from '../content/engagements';
import EngagementWalkthrough from './EngagementWalkthrough';

const renderFor = (path: string) =>
  render(
    <MemoryRouter>
      <EngagementWalkthrough path={path} />
    </MemoryRouter>,
  );

describe('EngagementWalkthrough', () => {
  it.each(engagements)('renders the labeled ordered steps for $path', (engagement) => {
    const { container } = renderFor(engagement.path);
    expect(screen.getByRole('heading', { level: 2, name: 'How a typical engagement runs' })).toBeInTheDocument();
    expect(screen.getByText('Typical timeline; your engagement is scoped to your systems.')).toBeInTheDocument();
    const list = container.querySelector('ol') as HTMLElement;
    expect(
      within(list)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(engagement.steps.map((s) => s.title));
    for (const step of engagement.steps) expect(list.textContent).toContain(step.when);
    expect(container.querySelector(`a[href="/sample-deliverables#${engagement.sampleAnchor}"]`)).not.toBeNull();
    expect(container.querySelector('a[href="/services"]')).not.toBeNull();
  });

  it('renders nothing for a route without a walkthrough', () => {
    expect(renderFor('/pricing').container).toBeEmptyDOMElement();
  });
});
