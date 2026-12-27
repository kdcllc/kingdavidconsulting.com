export function parseSitemapLocs(xml: string): string[];

export function buildPayload(input: { key: string; urls: string[] }): {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
};
