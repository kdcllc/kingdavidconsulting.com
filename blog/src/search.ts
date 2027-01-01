// Bundled to /search.js: the DOM layer of the search page. Logic lives in searchCore.ts.

import { createLoader, dateLabel, queryUrl, search, statusParts, type Hit, type SearchState, type StatusPart } from './searchCore';
import { SEARCH_IDS, SEARCH_INDEX_PATH, SEARCH_PARAM, type SearchDoc } from './searchDom';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

/** A link only for a same-origin, root-relative path; anything else is plain text. */
function linkNode(href: unknown, text: string): Node {
  // One leading `/` not followed by `/` or `\`; no tab or newline, which URL parsing strips.
  if (typeof href === 'string' && /^\/(?:[^/\\\t\n\r][^\t\n\r]*)?$/.test(href)) {
    const link = element('a', text);
    link.href = href;
    return link;
  }
  return document.createTextNode(text);
}

function statusNode(part: StatusPart): Node {
  return typeof part === 'string' ? document.createTextNode(part) : linkNode(part.href, part.text);
}

function item({ doc, snippet }: Hit): HTMLLIElement {
  const link = linkNode(doc.url, doc.title);
  const time = element('time', dateLabel(doc.date));
  time.dateTime = doc.date;
  const meta = element('p', '', 'search-meta');
  meta.append(time, ...doc.tags.slice(0, 3).map((tag) => element('span', tag, 'search-tag')));
  const node = element('li', '', 'search-hit');
  node.append(link, meta);
  if (snippet) {
    const excerpt = element('p', '', 'search-snippet');
    excerpt.append(document.createTextNode(snippet.before), element('mark', snippet.match), document.createTextNode(snippet.after));
    node.append(excerpt);
  }
  return node;
}

async function fetchDocs(): Promise<SearchDoc[]> {
  const response = await fetch(SEARCH_INDEX_PATH, { credentials: 'same-origin' });
  if (!response.ok) throw new Error(`search index: ${response.status}`);
  return (await response.json()) as SearchDoc[];
}

function start(form: HTMLElement, input: HTMLInputElement, status: HTMLElement, results: HTMLElement): void {
  const loader = createLoader(fetchDocs);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let latest = 0;

  const show = (state: SearchState, hits: Hit[] = []): void => {
    status.replaceChildren(...statusParts(state).map(statusNode));
    results.replaceChildren(...hits.map(item));
  };

  const run = async (): Promise<void> => {
    clearTimeout(timer);
    const run = ++latest;
    const query = input.value.trim();
    history.replaceState(null, '', queryUrl(location.pathname, location.search, SEARCH_PARAM, query));
    if (!query) return show({ kind: 'idle' });
    if (!loader.isLoaded()) show({ kind: 'loading' });
    try {
      const docs = await loader.load();
      // A newer keystroke owns the page.
      if (run !== latest) return;
      const hits = search(docs, query);
      show({ kind: 'done', query, count: hits.length }, hits);
    } catch {
      if (run === latest) show({ kind: 'error', retry: loader.canRetry() });
    }
  };

  input.addEventListener('focus', loader.prefetch);
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => void run(), 150);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void run();
  });

  input.value = new URLSearchParams(location.search).get(SEARCH_PARAM) ?? '';
  if (input.value) void run();
}

const form = document.getElementById(SEARCH_IDS.form);
const input = document.getElementById(SEARCH_IDS.input) as HTMLInputElement | null;
const status = document.getElementById(SEARCH_IDS.status);
const results = document.getElementById(SEARCH_IDS.results);
if (form && input && status && results) start(form, input, status, results);
