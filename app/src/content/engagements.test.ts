import { describe, expect, it } from 'vitest';
import { siteRoutes } from '../site/routes';
import { deliverableTemplates } from './deliverables';
import { engagements } from './engagements';
import { getOffer } from './offers';

describe('engagement walkthroughs', () => {
  it('has one entry per service route', () => {
    const services = siteRoutes.filter((r) => r.kind === 'service').map((r) => r.path);
    expect(engagements.map((e) => e.path).sort()).toEqual([...services].sort());
  });

  it('anchors to an existing sample deliverable and offer', () => {
    const anchors = deliverableTemplates.map((t) => t.id);
    for (const e of engagements) {
      expect(anchors, e.path).toContain(e.sampleAnchor);
      expect(getOffer(e.offerId).id).toBe(e.offerId);
      expect(e.steps.length, e.path).toBeGreaterThanOrEqual(2);
    }
  });

  it('publishes no price or result figure', () => {
    expect(JSON.stringify(engagements.map((e) => e.steps))).not.toMatch(/[$%]/);
  });
});
