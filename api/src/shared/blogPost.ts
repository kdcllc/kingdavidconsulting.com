// Shared blog post contract: used by the blog build (blog/), the Hashnode importer and the MCP blog tools.
// Dependency-free; no side effects, no environment or clock access.

export const BLOG_ORIGIN = 'https://tech.kingdavidconsulting.com';
export const SITE_ORIGIN = 'https://kingdavidconsulting.com';

// Repo-relative content directories.
export const POSTS_DIR = 'blog/content/posts';
export const PAGES_DIR = 'blog/content/pages';
export const IMAGES_DIR = 'blog/content/images';

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_MAX = 120;
export const BODY_MAX_BYTES = 200_000;

/** The service pages a post may link to (see docs/blog-and-attribution.md). */
export const SERVICE_PATHS: readonly string[] = [
  '/for-ministries',
  '/microsoft-copilot-consulting',
  '/agent-kit',
  '/ai-agent-development-azure',
  '/azure-cost-optimization',
  '/dotnet-modernization',
  '/azure-migration-modernization',
  '/forward-deployed-engineer',
];

export interface PostFrontmatter {
  title: string;
  seoTitle?: string;
  description: string;
  slug: string;
  datePublished: string;
  dateModified?: string;
  tags: string[];
  cover?: string;
  coverAlt?: string;
  relatedServices: string[];
  draft?: boolean;
}

export const FRONTMATTER_KEYS = [
  'title',
  'seoTitle',
  'description',
  'slug',
  'datePublished',
  'dateModified',
  'tags',
  'cover',
  'coverAlt',
  'relatedServices',
  'draft',
] as const;

const TITLE_MAX = 110;
const TITLE_MAX_WORDS = 20;
const SEO_TITLE_MAX = 65;
const DESCRIPTION_MIN = 50;
const DESCRIPTION_MAX = 160;
const TAGS_MAX = 8;
const TAG_MAX = 40;
const SERVICES_MAX = 3;
const COVER_RE = /^\/images\/.+\.(?:webp|avif|png|jpg|svg)$/;

const isKey = (key: string): boolean => (FRONTMATTER_KEYS as readonly string[]).includes(key);

const isPlainObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

const isText = (v: unknown, min: number, max: number): v is string => typeof v === 'string' && v.trim().length >= min && v.length <= max;

/** True for a real calendar date written `YYYY-MM-DD`. */
function isDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const ms = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(v);
}

/** Validate post frontmatter and apply its defaults (draft, tags, dateModified). Never throws. */
export function validateFrontmatter(
  data: unknown,
): { ok: true; value: PostFrontmatter } | { ok: false; errors: { field: string; message: string }[] } {
  if (!isPlainObject(data)) return { ok: false, errors: [{ field: 'frontmatter', message: 'must be an object' }] };
  const errors: { field: string; message: string }[] = [];
  const check = (ok: boolean, field: string, message: string): void => {
    if (!ok) errors.push({ field, message });
  };
  for (const key of Object.keys(data)) check(isKey(key), key, 'unknown key');

  const { title, seoTitle, description, slug, datePublished, dateModified, cover, coverAlt, relatedServices, draft } = data;
  const tags = data.tags === undefined ? [] : data.tags;

  check(isText(title, 1, TITLE_MAX), 'title', `must be 1-${TITLE_MAX} characters`);
  check(
    typeof title !== 'string' || title.trim().split(/\s+/).length <= TITLE_MAX_WORDS,
    'title',
    `must be at most ${TITLE_MAX_WORDS} words`,
  );
  if (seoTitle !== undefined) check(isText(seoTitle, 1, SEO_TITLE_MAX), 'seoTitle', `must be 1-${SEO_TITLE_MAX} characters`);
  else check(typeof title !== 'string' || title.length <= SEO_TITLE_MAX, 'seoTitle', `required when title exceeds ${SEO_TITLE_MAX}`);
  check(isText(description, DESCRIPTION_MIN, DESCRIPTION_MAX), 'description', `must be ${DESCRIPTION_MIN}-${DESCRIPTION_MAX} characters`);
  check(typeof slug === 'string' && slug.length <= SLUG_MAX && SLUG_RE.test(slug), 'slug', 'must be a lowercase hyphenated slug');
  check(isDate(datePublished), 'datePublished', 'must be a real YYYY-MM-DD date');
  if (dateModified !== undefined) {
    check(isDate(dateModified), 'dateModified', 'must be a real YYYY-MM-DD date');
    check(!isDate(dateModified) || !isDate(datePublished) || dateModified >= datePublished, 'dateModified', 'is before datePublished');
  }
  check(
    Array.isArray(tags) && tags.length <= TAGS_MAX && tags.every((tag) => isText(tag, 1, TAG_MAX)),
    'tags',
    `must be at most ${TAGS_MAX} entries of 1-${TAG_MAX} characters`,
  );
  if (cover !== undefined) {
    check(typeof cover === 'string' && COVER_RE.test(cover) && !cover.includes('..'), 'cover', 'must be an image path under /images/');
    check(coverAlt !== undefined, 'coverAlt', 'required with cover');
  }
  if (coverAlt !== undefined) check(typeof coverAlt === 'string' && coverAlt.trim().length > 0, 'coverAlt', 'must be non-empty text');
  check(
    Array.isArray(relatedServices) &&
      relatedServices.length >= 1 &&
      relatedServices.length <= SERVICES_MAX &&
      relatedServices.every((path) => typeof path === 'string' && SERVICE_PATHS.includes(path)),
    'relatedServices',
    `must be 1-${SERVICES_MAX} service paths`,
  );
  check(
    !Array.isArray(relatedServices) || new Set(relatedServices).size === relatedServices.length,
    'relatedServices',
    'must not list the same service twice',
  );
  if (draft !== undefined) check(typeof draft === 'boolean', 'draft', 'must be true or false');

  if (errors.length > 0) return { ok: false, errors };
  // Every field was checked above.
  const value = {
    ...data,
    tags,
    dateModified: dateModified ?? datePublished,
    draft: draft ?? false,
  } as unknown as PostFrontmatter;
  return { ok: true, value };
}

export function postPath(slug: string): string {
  return `${POSTS_DIR}/${slug}.md`;
}

export function canonicalFor(kind: 'post' | 'page', slug: string): string {
  return kind === 'post' ? `${BLOG_ORIGIN}/${slug}` : `${BLOG_ORIGIN}/page/${slug}`;
}

/** Write a post file: JSON-valued frontmatter (valid YAML flow scalars) without default values, then the body. */
export function serializePost(fm: PostFrontmatter, body: string): string {
  const isDefault: Partial<Record<(typeof FRONTMATTER_KEYS)[number], boolean>> = {
    dateModified: fm.dateModified === fm.datePublished,
    tags: fm.tags?.length === 0,
    draft: fm.draft === false,
  };
  const lines = FRONTMATTER_KEYS.filter((key) => fm[key] !== undefined && !isDefault[key]).map(
    (key) => `${key}: ${JSON.stringify(fm[key])}\n`,
  );
  return `---\n${lines.join('')}---\n\n${body.trimEnd()}\n`;
}

/** Read the subset `serializePost` writes. Does not validate: pass `data` to `validateFrontmatter`. */
export function parsePost(text: string): { ok: true; data: Record<string, unknown>; body: string } | { ok: false; error: string } {
  const lines = text.replaceAll('\r\n', '\n').split('\n');
  const fail = (index: number, message: string) => ({ ok: false as const, error: `line ${index + 1}: ${message}` });
  if (lines[0] !== '---') return fail(0, 'expected ---');

  const data: Record<string, unknown> = {};
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (line === '---') {
      const body = lines.slice(i + 1).join('\n');
      return { ok: true, data, body: body.startsWith('\n') ? body.slice(1) : body };
    }
    // The s flag admits U+2028 and U+2029, which JSON.stringify leaves unescaped.
    const match = /^([A-Za-z]+): (.+)$/s.exec(line);
    if (!match) return fail(i, 'expected "key: value" or ---');
    const [, key = '', raw = ''] = match;
    if (!isKey(key)) return fail(i, `unknown key ${key}`);
    if (Object.hasOwn(data, key)) return fail(i, `duplicate key ${key}`);
    try {
      data[key] = JSON.parse(raw);
    } catch {
      return fail(i, `value of ${key} is not JSON`);
    }
  }
  return fail(lines.length - 1, 'missing closing ---');
}
