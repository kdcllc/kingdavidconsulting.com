// Browser-safe search logic: pure functions with no DOM or Node APIs.

import type { SearchDoc } from './searchDom';

const MAX_TOKENS = 8;
const MAX_OCCURRENCES = 5;
const CONTEXT = 80;

export function normalize(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
}

export function tokenize(query: string): string[] {
  const tokens = normalize(query)
    .split(/[^a-z0-9.#+]+/)
    .map((token) => token.replace(/\.+$/, ''))
    // A leading dot stays only on a name such as `.net`, so it does not match "internet".
    .map((token) => (/^\.[a-z]+$/.test(token) ? token : token.replace(/^\.+/, '')))
    .filter((token) => token.length > 1 || /^\d$/.test(token));
  return [...new Set(tokens)].slice(0, MAX_TOKENS);
}

export interface Hit {
  doc: SearchDoc;
  score: number;
  snippet: { before: string; match: string; after: string } | null;
}

function scoreDoc(doc: SearchDoc, tokens: string[]): number | null {
  const title = normalize(doc.title);
  const flat: [string, number][] = [
    [title, 10],
    [normalize(doc.tags.join(' ')), 6],
    [normalize(doc.headings.join(' ')), 4],
    [normalize(doc.description), 3],
  ];
  const text = normalize(doc.text);
  let score = 0;
  for (const token of tokens) {
    let gained = 0;
    for (const [field, weight] of flat) if (field.includes(token)) gained += weight;
    gained += Math.min(text.split(token).length - 1, MAX_OCCURRENCES);
    if (gained === 0) return null;
    for (let at = title.indexOf(token); at >= 0; at = title.indexOf(token, at + 1)) {
      if (!/[a-z0-9]/.test(title.charAt(at - 1))) {
        gained += 5;
        break;
      }
    }
    score += gained;
  }
  return score;
}

/** The original-text range of the earliest token; normalizing can change lengths, so offsets are mapped back. */
function locate(text: string, tokens: string[]): [number, number] | null {
  let normalized = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let offset = 0;
  for (const char of text) {
    const plain = normalize(char);
    for (let i = 0; i < plain.length; i++) {
      starts.push(offset);
      ends.push(offset + char.length);
    }
    normalized += plain;
    offset += char.length;
  }
  let first: { at: number; length: number } | undefined;
  for (const token of tokens) {
    const at = normalized.indexOf(token);
    if (at >= 0 && (!first || at < first.at)) first = { at, length: token.length };
  }
  if (!first) return null;
  let end = ends[first.at + first.length - 1] as number;
  while (/^\p{M}/u.test(text.slice(end))) end++;
  return [starts[first.at] as number, end];
}

function snippetOf(text: string, tokens: string[]): Hit['snippet'] {
  const range = locate(text, tokens);
  if (!range) return null;
  const [start, end] = range;
  const from = Math.max(0, start - CONTEXT);
  const to = Math.min(text.length, end + CONTEXT);
  let before = text.slice(from, start);
  let after = text.slice(end, to);
  if (from > 0) {
    // Drop the partial word at the cut.
    if (!/\s/.test(text.charAt(from - 1))) before = before.replace(/^\S*/, '');
    before = `…${before.trimStart()}`;
  }
  if (to < text.length) {
    if (!/\s/.test(text.charAt(to))) after = after.replace(/\S*$/, '');
    after = `${after.trimEnd()}…`;
  }
  return { before, match: text.slice(start, end), after };
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function search(docs: SearchDoc[], query: string, limit = 50): Hit[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];
  return docs
    .flatMap((doc) => {
      const score = scoreDoc(doc, tokens);
      return score === null ? [] : [{ doc, score }];
    })
    .sort((a, b) => b.score - a.score || compare(b.doc.date, a.doc.date) || compare(a.doc.url, b.doc.url))
    .slice(0, limit)
    .map(({ doc, score }) => ({ doc, score, snippet: snippetOf(doc.text, tokens) ?? snippetOf(doc.description, tokens) }));
}

export type SearchState = { kind: 'idle' } | { kind: 'loading' } | { kind: 'error' } | { kind: 'done'; query: string; count: number };

export function statusText(state: SearchState): string {
  if (state.kind === 'idle') return 'Type to search all posts.';
  if (state.kind === 'loading') return 'Loading the search index…';
  if (state.kind === 'error') return 'Search is unavailable right now. Browse topics or the archive instead.';
  const { query, count } = state;
  if (count === 0) return `No posts match “${query}”. Try fewer words, or browse topics or the archive.`;
  return `${count} ${count === 1 ? 'result' : 'results'} for “${query}”`;
}

/** The page URL with the query parameter set, or removed when the query is empty. */
export function queryUrl(pathname: string, currentSearch: string, param: string, query: string): string {
  const params = new URLSearchParams(currentSearch);
  if (query) params.set(param, query);
  else params.delete(param);
  const rest = params.toString();
  return rest ? `${pathname}?${rest}` : pathname;
}

export function dateLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Fetches the index once and caches it; a failed load is retried by the next call, one time only. A prefetch is not counted. */
export function createLoader(fetchDocs: () => Promise<SearchDoc[]>) {
  let pending: Promise<SearchDoc[]> | undefined;
  let attempts = 0;
  let prefetched = false;
  let loaded = false;
  const start = (): Promise<SearchDoc[]> => {
    const request = fetchDocs().then((docs) => {
      loaded = true;
      return docs;
    });
    pending = request;
    request.catch(() => {
      if (attempts < 2) pending = undefined;
    });
    return request;
  };
  const load = (): Promise<SearchDoc[]> => {
    if (pending) return pending;
    attempts++;
    return start();
  };
  return {
    load,
    isLoaded: (): boolean => loaded,
    /** Starts one fetch ahead of a search, never spending the first load or its retry. */
    prefetch: (): void => {
      if (prefetched || attempts > 0) return;
      prefetched = true;
      void start().catch(() => undefined);
    },
  };
}
