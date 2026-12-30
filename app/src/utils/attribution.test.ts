// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ATTRIBUTION_LIMITS } from '../site/contactContract';
import { SITE_ORIGIN } from '../site/routes';
import { attributionFrom, captureAttribution, readAttribution, sessionStore } from './attribution';

const memory = () => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

const fail = () => {
  throw new Error('SecurityError');
};

const utm = {
  search: '?utm_source=nuget&utm_medium=readme&utm_campaign=cronscheduler.aspnetcore&utm_content=a&utm_term=b',
  pathname: '/contact',
};
const plain = { search: '?topic=copilot', pathname: '/contact' };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('captureAttribution', () => {
  it('stores utm values and the landing path under kdc_attribution', () => {
    const store = memory();
    captureAttribution(utm, '', store);
    expect([...store.data.keys()]).toEqual(['kdc_attribution']);
    expect(readAttribution(store)).toEqual({
      source: 'nuget',
      medium: 'readme',
      campaign: 'cronscheduler.aspnetcore',
      content: 'a',
      term: 'b',
      landingPath: '/contact',
    });
  });

  it('stores an external referrer without its query', () => {
    const store = memory();
    captureAttribution(plain, 'https://github.com/kdcllc?tab=repositories', store);
    expect(readAttribution(store)).toEqual({ referrer: 'https://github.com/kdcllc', landingPath: '/contact' });
  });

  it.each([
    ['no referrer', ''],
    ['the production origin', `${SITE_ORIGIN}/services`],
    ['the apex domain', 'https://kingdavidconsulting.com/work'],
    ['the www domain', 'https://www.kingdavidconsulting.com/work'],
    ['the current origin', `${window.location.origin}/services`],
    ['an unparsable referrer', 'not a url'],
  ])('stores nothing without utm and with %s', (_name, referrer) => {
    const store = memory();
    captureAttribution(plain, referrer, store);
    expect(store.data.size).toBe(0);
  });

  it('leaves an internal referrer out of a utm visit', () => {
    const store = memory();
    captureAttribution(utm, `${SITE_ORIGIN}/services`, store);
    expect(readAttribution(store)).not.toHaveProperty('referrer');
  });

  it('passes values through the shared limits', () => {
    const long = 's'.repeat(ATTRIBUTION_LIMITS.utm + 1);
    expect(attributionFrom({ search: `?utm_source=${long}&utm_medium=readme`, pathname: '/contact' }, '')).toEqual({
      medium: 'readme',
      landingPath: '/contact',
    });
  });

  it('reads utm keys after a literal &amp; separator', () => {
    const search = '?utm_source=nuget&amp;utm_medium=readme&amp;utm_campaign=cronscheduler.aspnetcore';
    expect(attributionFrom({ search, pathname: '/contact' }, '')).toEqual({
      source: 'nuget',
      medium: 'readme',
      campaign: 'cronscheduler.aspnetcore',
      landingPath: '/contact',
    });
  });

  it('handles every utm key behind &amp;, including a leading one', () => {
    const search = '?amp;utm_source=s&amp;utm_medium=m&amp;utm_campaign=c&amp;utm_content=a&amp;utm_term=t';
    expect(attributionFrom({ search, pathname: '/contact' }, '')).toEqual({
      source: 's',
      medium: 'm',
      campaign: 'c',
      content: 'a',
      term: 't',
      landingPath: '/contact',
    });
  });

  it('prefers the unprefixed key over an amp; one, in either order', () => {
    const search = '?amp;utm_source=escaped&utm_source=plain&utm_medium=plain&amp;utm_medium=escaped';
    expect(attributionFrom({ search, pathname: '/contact' }, '')).toMatchObject({ source: 'plain', medium: 'plain' });
  });

  it('keeps the first touch', () => {
    const store = memory();
    captureAttribution(utm, '', store);
    captureAttribution({ search: '?utm_source=github', pathname: '/work' }, '', store);
    expect(readAttribution(store)?.source).toBe('nuget');
    expect(readAttribution(store)?.landingPath).toBe('/contact');
  });

  it.each([
    ['getItem', { getItem: fail, setItem: () => {} }],
    ['setItem', { getItem: () => null, setItem: fail }],
  ])('swallows a storage %s error', (_name, store) => {
    expect(() => captureAttribution(utm, '', store)).not.toThrow();
  });
});

describe('readAttribution', () => {
  it.each([
    ['nothing stored', null],
    ['bad JSON', '{'],
    ['a non-object', '"x"'],
    ['only invalid values', '{"source":"<script>"}'],
  ])('returns undefined for %s', (_name, stored) => {
    expect(readAttribution({ getItem: () => stored })).toBeUndefined();
  });

  it('returns undefined when storage throws', () => {
    expect(readAttribution({ getItem: fail })).toBeUndefined();
  });
});

describe('attributionFrom and sessionStore', () => {
  it('computes attribution without storing it', () => {
    expect(attributionFrom(utm, '')?.source).toBe('nuget');
    expect(attributionFrom(plain, '')).toBeUndefined();
  });

  it('returns sessionStorage, or an empty stand-in when access throws', () => {
    expect(sessionStore()).toBe(window.sessionStorage);
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(fail);
    const store = sessionStore();
    store.setItem('k', 'v');
    expect(store.getItem('k')).toBeNull();
  });
});
