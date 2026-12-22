import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { WorkPage } from './WorkPage';

const banned =
  /digital transformation|unlock value|holistic|end-to-end solutions|readiness journey|cutting-edge|best-in-class|partner on your journey|proven track record|heavy technical noise/i;

describe('WorkPage', () => {
  const setup = async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }));
    const view = render(
      <MemoryRouter>
        <WorkPage />
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { level: 2, name: 'What you can inspect after an engagement' });
    return view;
  };

  it('has one h1', async () => {
    await setup();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('orders capabilities, ministries, OSS proof, clients, then handover', async () => {
    await setup();
    const caps = screen.getByRole('heading', { level: 2, name: 'What an embedded engineer brings to your team' });
    const oss = screen.getByRole('heading', { name: 'kdcllc/skills' });
    const ministries = screen.getByRole('heading', { level: 2, name: 'Ministries we have served' });
    const clients = screen.getByRole('heading', { name: /previous client engagements/i });
    const handover = screen.getByRole('heading', { name: 'What you can inspect after an engagement' });
    const before = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(before(caps, ministries)).toBe(true);
    expect(before(ministries, oss)).toBe(true);
    expect(before(oss, clients)).toBe(true);
    expect(before(clients, handover)).toBe(true);
  });

  it('pins the hero description byte-exact', async () => {
    const { container } = await setup();
    expect(container.querySelector('.page-hero-description')?.textContent).toBe(
      'What our embedded engineers deliver, open-source code you can read on GitHub, the ministries we have served, and what you keep after an engagement.',
    );
  });

  it('has no "case study" text outside the FAQ section', async () => {
    const { container } = await setup();
    const faqHeading = screen.queryByRole('heading', { name: 'Frequently asked questions' });
    const faq = faqHeading?.closest('section');
    const offenders = Array.from(container.querySelectorAll('*')).filter(
      (el) => !faq?.contains(el) && Array.from(el.childNodes).some((n) => n.nodeType === 3 && /case stud/i.test(n.textContent ?? '')),
    );
    expect(offenders).toEqual([]);
  });

  it('contains no banned phrase', async () => {
    const { container } = await setup();
    expect(container.textContent).not.toMatch(banned);
  });
});
