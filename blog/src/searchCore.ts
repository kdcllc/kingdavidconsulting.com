// Browser-safe search logic: pure functions with no DOM or Node APIs.

import { ARCHIVE_PATH, TOPICS_PATH, type SearchDoc } from './searchDom';

const MAX_TOKENS = 8;
const MAX_OCCURRENCES = 5;
const CONTEXT = 80;
// Two spellings of one term.
const EQUIVALENTS: Record<string, string> = { '.net': 'dotnet', dotnet: '.net' };

/** The token and, when it has one, its other spelling. */
const spellings = (token: string): string[] => {
  const other = Object.hasOwn(EQUIVALENTS, token) ? EQUIVALENTS[token] : undefined;
  return other ? [token, other] : [token];
};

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

function startsWord(text: string, term: string): boolean {
  for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + 1)) {
    if (!/[a-z0-9]/.test(text.charAt(at - 1))) return true;
  }
  return false;
}

function scoreDoc(doc: SearchDoc, tokens: string[]): number | null {
  const title = normalize(doc.title);
  const flat: [string, number][] = [
    [title, 10],
    [normalize([...doc.tags, ...(doc.slugs ?? [])].join(' ')), 6],
    [normalize(doc.headings.join(' ')), 4],
    [normalize(doc.description), 3],
  ];
  const text = normalize(doc.text);
  let score = 0;
  for (const token of tokens) {
    const terms = spellings(token);
    let gained = 0;
    for (const [field, weight] of flat) if (terms.some((term) => field.includes(term))) gained += weight;
    const occurrences = terms.reduce((sum, term) => sum + text.split(term).length - 1, 0);
    gained += Math.min(occurrences, MAX_OCCURRENCES);
    if (gained === 0) return null;
    if (terms.some((term) => startsWord(title, term))) gained += 5;
    score += gained;
  }
  return score;
}

/** The original-text range of the earliest token in either spelling; normalizing can change lengths, so offsets are mapped back. */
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
  for (const token of tokens.flatMap(spellings)) {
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

export type SearchState =
  { kind: 'idle' } | { kind: 'loading' } | { kind: 'error'; retry?: boolean } | { kind: 'done'; query: string; count: number };

export type StatusPart = string | { href: string; text: string };

const TOPICS: StatusPart = { href: TOPICS_PATH, text: 'Topics' };
const ARCHIVE: StatusPart = { href: ARCHIVE_PATH, text: 'Archive' };

/** The status message as plain text and links, so the page never has to find links inside the query. */
export function statusParts(state: SearchState): StatusPart[] {
  if (state.kind === 'idle') return ['Type to search all posts.'];
  if (state.kind === 'loading') return ['Loading the search index…'];
  if (state.kind === 'error') {
    const next = state.retry === false ? 'Reload the page' : 'Press Search';
    return [`Search is unavailable right now. ${next} to try again, or browse `, TOPICS, ' or the ', ARCHIVE, '.'];
  }
  const { query, count } = state;
  if (count === 0) return [`No posts match “${query}”. Try fewer words, or browse `, TOPICS, ' or the ', ARCHIVE, '.'];
  return [`${count} ${count === 1 ? 'result' : 'results'} for “${query}”`];
}

export function statusText(state: SearchState): string {
  return statusParts(state)
    .map((part) => (typeof part === 'string' ? part : part.text))
    .join('');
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

/** Fetches the index once and caches it; a failed load is retried by the next call, one time only. A prefetch is not counted, and a call that joined a failing one fetches again. */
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
    // No attempts yet means `pending` is the prefetch; its rejection has already cleared it here.
    if (pending) return attempts === 0 ? pending.catch(load) : pending;
    attempts++;
    return start();
  };
  return {
    load,
    isLoaded: (): boolean => loaded,
    /** Whether another `load` after a failure fetches again. */
    canRetry: (): boolean => attempts < 2,
    /** Starts one fetch ahead of a search, never spending the first load or its retry. */
    prefetch: (): void => {
      if (prefetched || attempts > 0) return;
      prefetched = true;
      void start().catch(() => undefined);
    },
  };
}
