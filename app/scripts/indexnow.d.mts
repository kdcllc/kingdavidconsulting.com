export function parseSitemapLocs(xml: string): string[];

export function buildPayload(input: { key: string; urls: string[] }): {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
};

export const DEFAULT_DIST: string;

export const POLL_TIMEOUT_MS: number;

export const SUBMIT_TIMEOUT_MS: number;

export function normalizeSitemap(text: string): string;

export function isSitemapLive(expected: string, fetchImpl?: typeof fetch): Promise<boolean>;
