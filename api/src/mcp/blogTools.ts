// Blog tools of the MCP connector: list, read, draft, add images and publish posts in blog/content through pull requests.
// Nothing here deletes content; the only removal is a post's branch after its pull request is merged.
import { createHash } from 'node:crypto';
import { lookup as dnsLookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { posix } from 'node:path';
import {
  BLOG_ORIGIN,
  BODY_MAX_BYTES,
  FRONTMATTER_KEYS,
  IMAGES_DIR,
  parsePost,
  POSTS_DIR,
  postPath,
  SERVICE_PATHS,
  serializePost,
  SLUG_MAX,
  SLUG_RE,
  validateFrontmatter,
} from '../shared/blogPost.js';
import { COMPARE_FILES_MAX, type ChangedFile, type PullRequest, type RepoClient } from '../lib/github/repo.js';

export interface BlogDeps {
  repo: RepoClient;
  /** Used to download images. */
  fetch: typeof fetch;
  /** Defaults to node:dns. */
  lookup?: (host: string) => Promise<{ address: string }[]>;
}

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean };

const ok = (value: unknown): ToolResult => ({ content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] });
const toolError = (text: string): ToolResult => ({ content: [{ type: 'text', text }], isError: true });

const BRANCH_PREFIX = 'blog/';
/** A post's pull request may change only files under this folder. */
const CONTENT_PREFIX = 'blog/content/';
const OUTSIDE_SHOWN = 10;
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TIMEOUT_MS = 10_000;
const ALT_MAX = 300;
const READ_BATCH = 8;
const IMAGE_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
};
const BAD_SLUG = 'slug must be a lowercase hyphenated slug.';

const slugProperty = { type: 'string', pattern: SLUG_RE.source, maxLength: SLUG_MAX, description: 'The post slug' };
const text = { type: 'string' };
const frontmatterProperties: Record<(typeof FRONTMATTER_KEYS)[number], object> = {
  title: text,
  seoTitle: { type: 'string', description: 'Required when the title is over 65 characters' },
  description: { type: 'string', description: '50-160 characters' },
  slug: slugProperty,
  datePublished: { type: 'string', description: 'YYYY-MM-DD' },
  dateModified: { type: 'string', description: 'YYYY-MM-DD' },
  tags: { type: 'array', items: text, maxItems: 8 },
  cover: { type: 'string', description: 'A path under /images/, as returned by add_post_image' },
  coverAlt: { type: 'string', description: 'Required with cover' },
  relatedServices: { type: 'array', items: { type: 'string', enum: [...SERVICE_PATHS] }, minItems: 1, maxItems: 3 },
  draft: { type: 'boolean' },
};

export const BLOG_TOOLS = [
  {
    name: 'list_posts',
    title: 'List blog posts',
    description: 'Blog posts that are published or waiting in an open pull request, newest first.',
    inputSchema: {
      type: 'object',
      properties: { includeDrafts: { type: 'boolean', default: false } },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'get_post',
    title: 'Get a blog post',
    description: 'The Markdown and frontmatter of one post, from its open pull request if there is one.',
    inputSchema: { type: 'object', properties: { slug: slugProperty }, required: ['slug'], additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'draft_post',
    title: 'Draft a blog post',
    description:
      "Create or update a post on its own branch and open a pull request. It does not publish. Do not start the body with a '# <title>' line; the title comes from frontmatter.",
    inputSchema: {
      type: 'object',
      properties: {
        frontmatter: {
          type: 'object',
          properties: frontmatterProperties,
          required: ['title', 'description', 'slug', 'datePublished', 'relatedServices'],
          additionalProperties: false,
        },
        body: { type: 'string', description: 'Markdown, without frontmatter' },
        message: { type: 'string', description: 'Commit message' },
      },
      required: ['frontmatter', 'body'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: 'add_post_image',
    title: 'Add a post image',
    description:
      'Download an https image (PNG, JPEG, WebP, AVIF or GIF, up to 5 MB) onto a drafted post’s branch and return its Markdown. Call draft_post first.',
    inputSchema: {
      type: 'object',
      properties: { slug: slugProperty, url: { type: 'string' }, alt: { type: 'string', maxLength: ALT_MAX } },
      required: ['slug', 'url', 'alt'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: 'publish_post',
    title: 'Publish a blog post',
    description:
      'Publishes to the live blog. Only call when the user explicitly asks to publish this slug. Merges the post’s pull request when every check has succeeded.',
    inputSchema: { type: 'object', properties: { slug: slugProperty }, required: ['slug'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
  },
] as const;

const isSlug = (v: unknown): v is string => typeof v === 'string' && v.length <= SLUG_MAX && SLUG_RE.test(v);

// ---------------------------------------------------------------------------
// list, get, draft
// ---------------------------------------------------------------------------

interface Listed {
  slug: string;
  title?: unknown;
  datePublished?: unknown;
  draft?: boolean;
  prUrl?: string;
  error?: string;
}

async function readListed(repo: RepoClient, slug: string, ref: string, prUrl?: string): Promise<Listed | null> {
  const file = await repo.getFile(postPath(slug), ref);
  if (!file) return null;
  const link = prUrl === undefined ? {} : { prUrl };
  const parsed = parsePost(file.text);
  if (!parsed.ok) return { slug, ...link, error: parsed.error };
  const { title, datePublished, draft } = parsed.data;
  return { slug, title, datePublished, draft: draft === true, ...link };
}

async function listPosts(args: Record<string, unknown>, { repo }: BlogDeps): Promise<ToolResult> {
  const onBase = (await repo.listDir(POSTS_DIR, repo.base))
    .filter((e) => e.name.endsWith('.md'))
    .map((e) => ({ slug: e.name.slice(0, -3), ref: repo.base, prUrl: undefined as string | undefined }));
  const inPrs = (await repo.listOpenPrs())
    .filter((pr) => pr.head.startsWith(BRANCH_PREFIX) && isSlug(pr.head.slice(BRANCH_PREFIX.length)))
    .map((pr) => ({ slug: pr.head.slice(BRANCH_PREFIX.length), ref: pr.head, prUrl: pr.url }));
  const sources = [...onBase, ...inPrs];
  const posts = new Map<string, Listed>();
  for (let i = 0; i < sources.length; i += READ_BATCH) {
    const batch = sources.slice(i, i + READ_BATCH);
    // Pull requests come last, so their version replaces the one on the base branch.
    for (const post of await Promise.all(batch.map((s) => readListed(repo, s.slug, s.ref, s.prUrl)))) {
      if (post) posts.set(post.slug, post);
    }
  }
  const date = (p: Listed): string => (typeof p.datePublished === 'string' ? p.datePublished : '');
  return ok({
    posts: [...posts.values()]
      .filter((p) => args.includeDrafts === true || p.draft !== true)
      .sort((a, b) => date(b).localeCompare(date(a)) || a.slug.localeCompare(b.slug)),
  });
}

async function getPost(args: Record<string, unknown>, { repo }: BlogDeps): Promise<ToolResult> {
  const { slug } = args;
  if (!isSlug(slug)) return toolError(BAD_SLUG);
  const pr = await repo.findOpenPr(`${BRANCH_PREFIX}${slug}`);
  const file = await repo.getFile(postPath(slug), pr ? pr.head : repo.base);
  return file ? { content: [{ type: 'text', text: file.text }] } : toolError('No post has that slug.');
}

function bodyErrors(body: unknown): { field: string; message: string }[] {
  if (typeof body !== 'string' || !body.trim()) return [{ field: 'body', message: 'must be non-empty text' }];
  const errors: { field: string; message: string }[] = [];
  if (Buffer.byteLength(body, 'utf8') > BODY_MAX_BYTES) errors.push({ field: 'body', message: `must be at most ${BODY_MAX_BYTES} bytes` });
  if (/<script/i.test(body)) errors.push({ field: 'body', message: 'must not contain <script' });
  return errors;
}

async function draftPost(args: Record<string, unknown>, { repo }: BlogDeps): Promise<ToolResult> {
  const fm = validateFrontmatter(args.frontmatter);
  const errors = [...(fm.ok ? [] : fm.errors), ...bodyErrors(args.body)];
  if (!fm.ok || errors.length > 0) return toolError(`The post was not drafted: ${JSON.stringify(errors)}`);
  const { slug, title } = fm.value;
  const branch = `${BRANCH_PREFIX}${slug}`;
  const path = postPath(slug);
  const message = typeof args.message === 'string' && args.message.trim() ? args.message.trim() : `Blog: draft ${slug}`;

  await repo.ensureBranch(branch);
  const existing = await repo.getFile(path, branch);
  const content = Buffer.from(serializePost(fm.value, args.body as string), 'utf8').toString('base64');
  await repo.putFile(path, branch, content, message, existing?.sha);

  const prTitle = `Blog: ${title}`;
  const prBody = `Drafted from claude.ai through the King David Consulting connector.\n\nPost: \`${path}\``;
  let pr: PullRequest | null = await repo.findOpenPr(branch);
  if (pr) await repo.updatePr(pr.number, prTitle, prBody);
  else pr = await repo.createPr(branch, prTitle, prBody);
  return ok({
    branch,
    prNumber: pr.number,
    prUrl: pr.url,
    previewNote: 'CI runs the blog build gates on the pull request. Publish only after every check succeeds.',
  });
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
] as const) {
  blocked.addSubnet(net, prefix, 'ipv4');
}
// Teredo and 6to4 can carry a private IPv4 address.
blocked.addSubnet('2001::', 32, 'ipv6');
blocked.addSubnet('2002::', 16, 'ipv6');
// Only global unicast IPv6 is allowed; this leaves out loopback, link-local, unique-local and IPv4-mapped addresses.
const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');

function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, 'ipv4');
  return family === 6 && globalV6.check(address, 'ipv6') && !blocked.check(address, 'ipv6');
}

async function isPublicHost(hostname: string, lookup: NonNullable<BlogDeps['lookup']>): Promise<boolean> {
  try {
    const found = await lookup(hostname.replace(/^\[|\]$/g, ''));
    return found.length > 0 && found.every((a) => isPublicAddress(a.address));
  } catch {
    return false;
  }
}

/** The body, or `null` once it passes the size limit. */
async function readLimited(res: Response): Promise<Buffer | null> {
  if (Number(res.headers.get('content-length') ?? 0) > IMAGE_MAX_BYTES) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (res.body ?? []) as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > IMAGE_MAX_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function download(url: URL, deps: BlogDeps): Promise<{ bytes: Buffer; ext: string } | string> {
  try {
    const res = await deps.fetch(url.href, { redirect: 'error', signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });
    if (!res.ok) return `The image could not be downloaded (status ${res.status}).`;
    const type = (res.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
    const ext = Object.hasOwn(IMAGE_TYPES, type) ? IMAGE_TYPES[type] : undefined;
    if (!ext) return 'Only PNG, JPEG, WebP, AVIF and GIF images are accepted.';
    const bytes = await readLimited(res);
    if (!bytes) return 'The image is larger than 5 MB.';
    return bytes.length > 0 ? { bytes, ext } : 'The image is empty.';
  } catch {
    return 'The image could not be downloaded. Redirects are refused and the download must finish within 10 seconds.';
  }
}

async function addPostImage(args: Record<string, unknown>, deps: BlogDeps): Promise<ToolResult> {
  const { slug, url, alt } = args;
  if (!isSlug(slug)) return toolError(BAD_SLUG);
  if (typeof alt !== 'string' || !alt.trim() || alt.length > ALT_MAX) return toolError(`alt must be 1-${ALT_MAX} characters.`);
  const target = typeof url === 'string' ? URL.parse(url) : null;
  if (!target || target.protocol !== 'https:') return toolError('url must be an https:// URL.');
  const lookup = deps.lookup ?? ((host: string) => dnsLookup(host, { all: true }));
  if (!(await isPublicHost(target.hostname, lookup))) return toolError('That host is not a public address.');
  const branch = `${BRANCH_PREFIX}${slug}`;
  if (!(await deps.repo.branchExists(branch))) return toolError('That post has no branch yet. Call draft_post first.');

  const image = await download(target, deps);
  if (typeof image === 'string') return toolError(image);
  const name = `${createHash('sha256').update(image.bytes).digest('hex').slice(0, 12)}.${image.ext}`;
  const path = `${IMAGES_DIR}/${name}`;
  // The name is the content hash, so a file that is already there is this image.
  if (!(await deps.repo.getFile(path, branch))) {
    await deps.repo.putFile(path, branch, image.bytes.toString('base64'), `Blog: image for ${slug}`);
  }
  const safeAlt = alt
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[\\[\]]/g, '\\$&');
  return ok({ markdown: `![${safeAlt}](/images/${name})` });
}

// ---------------------------------------------------------------------------
// Publish
// ---------------------------------------------------------------------------

const isContentPath = (path: string): boolean => !path.split('/').includes('..') && posix.normalize(path).startsWith(CONTENT_PREFIX);

/** Why the pull request's files keep it from being merged, or `null` when all are blog content. */
function fileScopeError(files: ChangedFile[]): string | null {
  // A full list may have been cut off, so the files past it were never checked.
  if (files.length >= COMPARE_FILES_MAX) return 'Not published, nothing was merged. The pull request changes too many files to check.';
  const outside = files
    .flatMap((f) => (f.previous_filename === undefined ? [f.filename] : [f.filename, f.previous_filename]))
    .filter((path) => !isContentPath(path));
  if (outside.length === 0) return null;
  const more = outside.length > OUTSIDE_SHOWN ? ` and ${outside.length - OUTSIDE_SHOWN} more` : '';
  return `Not published, nothing was merged. The pull request changes files outside ${CONTENT_PREFIX}: ${outside.slice(0, OUTSIDE_SHOWN).join(', ')}${more}.`;
}

/** Why a listed entry keeps the pull request from being merged, or `null` when all are regular files. */
async function entryTypeError(repo: RepoClient, files: ChangedFile[], sha: string): Promise<string | null> {
  const tree = await repo.getTree(sha);
  if (!tree) return 'Not published, nothing was merged. The repository file tree is too large to check.';
  const entries = new Map(tree.map((e) => [e.path, e]));
  const bad = files.flatMap((f) =>
    [f.filename, f.previous_filename].flatMap((path) => {
      if (path === undefined) return [];
      const entry = entries.get(path);
      // A removed file and the old path of a rename are expected to be gone; any other file must be there to be checked.
      if (!entry) return path === f.filename && f.status !== 'removed' ? [`${path} (not found)`] : [];
      if (entry.mode === '120000') return [`${path} (symlink)`];
      if (entry.mode === '160000') return [`${path} (submodule)`];
      return entry.type === 'blob' ? [] : [`${path} (${entry.type})`];
    }),
  );
  if (bad.length === 0) return null;
  const more = bad.length > OUTSIDE_SHOWN ? ` and ${bad.length - OUTSIDE_SHOWN} more` : '';
  return `Not published, nothing was merged. The pull request changes entries that are not regular files: ${bad.slice(0, OUTSIDE_SHOWN).join(', ')}${more}.`;
}

/** For a branch that is behind the base: brings it up to date. Never merges. */
async function updateBehindBranch(repo: RepoClient, number: number, sha: string): Promise<ToolResult> {
  try {
    await repo.updateBranch(number, sha);
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    if (status !== 422) {
      return toolError(
        `Could not update the branch from ${repo.base} (HTTP ${status ?? 'unknown'}); update it on the pull request, then publish again.`,
      );
    }
    return toolError(
      `Not published. The branch is behind ${repo.base} and could not be updated (conflict). Update it on the pull request, then call publish_post again.`,
    );
  }
  return toolError(
    `Not published yet. The branch was updated from ${repo.base} and checks are re-running. Call publish_post again once they pass.`,
  );
}

async function publishPost(args: Record<string, unknown>, { repo }: BlogDeps): Promise<ToolResult> {
  const { slug } = args;
  if (!isSlug(slug)) return toolError(BAD_SLUG);
  const branch = `${BRANCH_PREFIX}${slug}`;
  const open = await repo.findOpenPr(branch);
  if (!open) return toolError('There is no open pull request for that post. Call draft_post first.');
  const { number, sha, baseRef, mergeableState } = await repo.getPr(open.number);
  // The files are read for `sha` itself, the commit the merge is pinned to, however the head moves.
  // The base is the branch name: the three-dot compare then starts at its current merge base with `sha`.
  const files = await repo.compareFiles(baseRef, sha);
  if (!files) return toolError('GitHub returned no file list for this pull request; nothing was merged.');
  const refused = fileScopeError(files) ?? (await entryTypeError(repo, files, sha));
  if (refused) return toolError(refused);
  if (!(await repo.checksOk(sha))) {
    const names = await repo.pendingChecks(sha);
    return toolError(`Not published. Checks pending or failed: ${names.join(', ') || 'they changed while being read; try again'}.`);
  }
  if (mergeableState === 'behind') return updateBehindBranch(repo, number, sha);
  let merged: { sha: string };
  try {
    merged = await repo.mergePr(number, sha);
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode !== 405) throw error;
    return updateBehindBranch(repo, number, sha);
  }
  // The post is published by now: a branch that stays behind must not read as a failed publish.
  const branchDeleted = await repo.deleteBranch(branch).then(
    () => true,
    () => false,
  );
  return ok({
    mergeSha: merged.sha,
    liveUrl: `${BLOG_ORIGIN}/${slug}`,
    note: `The deploy takes a few minutes.${branchDeleted ? '' : ` The branch ${branch} could not be removed.`}`,
  });
}

/** Runs a blog tool; `null` for a name that is not one. `deps` is `null` when publishing is not set up. */
export async function callBlogTool(name: string, args: Record<string, unknown>, deps: BlogDeps | null): Promise<ToolResult | null> {
  if (!BLOG_TOOLS.some((t) => t.name === name)) return null;
  if (!deps) return toolError('Blog publishing is not set up on this connector.');
  switch (name) {
    case 'list_posts':
      return listPosts(args, deps);
    case 'get_post':
      return getPost(args, deps);
    case 'draft_post':
      return draftPost(args, deps);
    case 'add_post_image':
      return addPostImage(args, deps);
    default:
      return publishPost(args, deps);
  }
}
