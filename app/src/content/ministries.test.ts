import { describe, expect, it } from 'vitest';
import { MINISTRIES_HEADING, MINISTRIES_INTRO, MINISTRIES_KICKER, MINISTRIES_SCOPE_LABEL, ministries } from './ministries';

describe('ministries content contract', () => {
  it('pins the section strings', () => {
    expect(MINISTRIES_KICKER).toBe('Ministry work');
    expect(MINISTRIES_HEADING).toBe('Ministries we have served');
    expect(MINISTRIES_INTRO).toBe(
      "A few of the ministries we have built for and supported. They are examples, not the limit: we bring the same embedded engineering to any ministry, from websites and apps to Microsoft 365, Azure and AI. Each name links to the ministry's own site.",
    );
    expect(MINISTRIES_SCOPE_LABEL).toBe('What we did:');
  });

  it('pins the three ministries in order', () => {
    expect(ministries).toEqual([
      { id: 'elijahnet', name: 'ElijahNet', url: 'https://elijahnet.net/', scope: 'Ebooks and back-end systems' },
      {
        id: 'word-of-messiah',
        name: 'Word of Messiah Ministries',
        url: 'https://wordofmessiah.org/',
        scope: "Ebooks, and a Microsoft 365 setup under Microsoft's nonprofit licensing",
      },
      { id: 'chavah', name: 'Chavah Messianic Radio', url: 'https://messianicradio.com/', scope: 'Web app development' },
    ]);
  });

  it('has 3 entries with unique ids', () => {
    expect(ministries).toHaveLength(3);
    expect(new Set(ministries.map((m) => m.id)).size).toBe(3);
  });

  it('uses https root urls', () => {
    for (const m of ministries) {
      const url = new URL(m.url);
      expect(url.protocol, m.id).toBe('https:');
      expect(url.pathname, m.id).toBe('/');
    }
  });
});
