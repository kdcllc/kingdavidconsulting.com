// Browser-safe search contract shared by the build and the search page script: no dependencies.

export const SEARCH_PATH = '/search';
export const SEARCH_INDEX_PATH = '/search-index.json';
export const SEARCH_SCRIPT_PATH = '/search.js';
/** Fallback destinations offered when search has nothing to show; a test keeps them equal to site.ts `routes`. */
export const TOPICS_PATH = '/tags';
export const ARCHIVE_PATH = '/archive';

export const SEARCH_IDS = { form: 'search-form', input: 'search-q', status: 'search-status', results: 'search-results' } as const;
export const SEARCH_PARAM = 'q';

export interface SearchDoc {
  /** Root-relative, such as `/why-i-built-agent-kit`. */
  url: string;
  title: string;
  description: string;
  /** Display labels. */
  tags: string[];
  /** Tag slugs that no label contains, such as `dotnet` for `.NET`: searched, never displayed. */
  slugs?: string[];
  headings: string[];
  text: string;
  /** `readingMinutes(words)` of the rendered body: the post page's "N min read". */
  minutes: number;
  /** `YYYY-MM-DD`. */
  date: string;
  cover?: { src: string; alt: string };
}
