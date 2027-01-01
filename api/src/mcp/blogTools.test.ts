// Blog tools against a fake repo client, a fake fetch and a fake DNS (no network).
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { BODY_MAX_BYTES, serializePost, type PostFrontmatter } from '../shared/blogPost.js';
import type { PullRequest, RepoClient } from '../lib/github/repo.js';
import { BLOG_TOOLS, callBlogTool, type BlogDeps } from './blogTools.js';

const fm: PostFrontmatter = {
  title: 'Hello',
  description: 'A description that is comfortably longer than fifty characters in total.',
  slug: 'hello',
  datePublished: '2026-12-01',
  tags: [],
  relatedServices: ['/agent-kit'],
};
const post = (over: Partial<PostFrontmatter> = {}) => serializePost({ ...fm, ...over }, 'Body');
const openPr: PullRequest = { number: 5, url: 'https://github.test/pull/5', head: 'blog/hello', sha: 'listed-sha' };

/** Files are keyed `ref:path`. */
function fakeRepo(files: Record<string, string> = {}, prs: PullRequest[] = []) {
  return {
    base: 'master',
    listDir: vi.fn<RepoClient['listDir']>((path, ref) =>
      Promise.resolve(
        Object.keys(files)
          .filter((k) => k.startsWith(`${ref}:${path}/`))
          .map((k) => ({ name: k.slice(k.lastIndexOf('/') + 1), path: k.slice(ref.length + 1) })),
      ),
    ),
    getFile: vi.fn<RepoClient['getFile']>((path, ref) => {
      const found = files[`${ref}:${path}`];
      return Promise.resolve(found === undefined ? null : { text: found, sha: 'file-sha' });
    }),
    branchExists: vi.fn<RepoClient['branchExists']>(() => Promise.resolve(true)),
    ensureBranch: vi.fn<RepoClient['ensureBranch']>(() => Promise.resolve()),
    putFile: vi.fn<RepoClient['putFile']>(() => Promise.resolve()),
    findOpenPr: vi.fn<RepoClient['findOpenPr']>((head) => Promise.resolve(prs.find((p) => p.head === head) ?? null)),
    listOpenPrs: vi.fn<RepoClient['listOpenPrs']>(() => Promise.resolve(prs)),
    createPr: vi.fn<RepoClient['createPr']>(() => Promise.resolve(openPr)),
    updatePr: vi.fn<RepoClient['updatePr']>(() => Promise.resolve()),
    getPr: vi.fn<RepoClient['getPr']>(() => Promise.resolve({ ...openPr, sha: 'head-sha', baseRef: 'master' })),
    checksOk: vi.fn<RepoClient['checksOk']>(() => Promise.resolve(true)),
    pendingChecks: vi.fn<RepoClient['pendingChecks']>(() => Promise.resolve([])),
    compareFiles: vi.fn<RepoClient['compareFiles']>(() => Promise.resolve([{ filename: 'blog/content/posts/hello.md', status: 'added' }])),
    // By default every path the compare lists is a regular file.
    getTree: vi.fn<RepoClient['getTree']>(() =>
      Promise.resolve(
        [
          'blog/content/posts/hello.md',
          'blog/content/posts/x.md',
          ...Array.from({ length: 299 }, (_, i) => `blog/content/images/${i}.png`),
        ].map((path) => ({ path, mode: '100644', type: 'blob' })),
      ),
    ),
    updateBranch: vi.fn<RepoClient['updateBranch']>(() => Promise.resolve()),
    mergePr: vi.fn<RepoClient['mergePr']>(() => Promise.resolve({ sha: 'merge-sha' })),
    deleteBranch: vi.fn<RepoClient['deleteBranch']>(() => Promise.resolve()),
  };
}

const publicLookup = () => Promise.resolve([{ address: '93.184.215.14' }]);
const image = (body: string | Uint8Array<ArrayBuffer> = 'png-bytes', type = 'image/png', headers: Record<string, string> = {}) =>
  new Response(body, { headers: { 'content-type': type, ...headers } });

function setup(repo = fakeRepo(), response: () => Response = () => image()) {
  const fetchMock = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(response()));
  const deps: BlogDeps = { repo, fetch: fetchMock as unknown as typeof fetch, lookup: publicLookup };
  return { repo, fetchMock, deps };
}

async function run(name: string, args: Record<string, unknown>, deps: BlogDeps | null) {
  const result = await callBlogTool(name, args, deps);
  const value = result?.content[0]?.text ?? '';
  return { isError: result?.isError === true, text: value, json: <T>() => JSON.parse(value) as T };
}

const clientCalls = (repo: ReturnType<typeof fakeRepo>) =>
  Object.values(repo).reduce<number>((n, f) => n + (typeof f === 'function' ? f.mock.calls.length : 0), 0);

describe('definitions', () => {
  it('annotates all five tools so claude.ai asks before writing', () => {
    expect(Object.fromEntries(BLOG_TOOLS.map((t) => [t.name, t.annotations]))).toEqual({
      list_posts: { readOnlyHint: true },
      get_post: { readOnlyHint: true },
      draft_post: { readOnlyHint: false, destructiveHint: false },
      add_post_image: { readOnlyHint: false, destructiveHint: false },
      publish_post: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    });
    expect(BLOG_TOOLS[4].description).toMatch(
      /^Publishes to the live blog\. Only call when the user explicitly asks to publish this slug\./,
    );
    expect(BLOG_TOOLS[2].description).toContain("Do not start the body with a '# <title>' line; the title comes from frontmatter.");
  });

  it('returns null for unknown names and says when publishing is not set up', async () => {
    expect(await callBlogTool('nope', {}, null)).toBeNull();
    for (const t of BLOG_TOOLS) {
      expect(await run(t.name, {}, null)).toMatchObject({ isError: true, text: 'Blog publishing is not set up on this connector.' });
    }
  });
});

describe('list_posts and get_post', () => {
  const files = {
    'master:blog/content/posts/old.md': post({ slug: 'old', title: 'Old', datePublished: '2026-01-01' }),
    'master:blog/content/posts/hidden.md': post({ slug: 'hidden', draft: true }),
    'master:blog/content/posts/broken.md': 'nonsense',
    'master:blog/content/posts/hello.md': post({ title: 'On base' }),
    'blog/hello:blog/content/posts/hello.md': post({ title: 'In the PR' }),
  };

  it('lists base and PR posts, leaving drafts out unless asked', async () => {
    const { deps } = setup(fakeRepo(files, [openPr, { ...openPr, head: 'feat/x' }]));
    type List = { posts: { slug: string; title?: string; prUrl?: string; error?: string }[] };
    const { posts } = (await run('list_posts', {}, deps)).json<List>();
    expect(posts.map((p) => p.slug)).toEqual(['hello', 'old', 'broken']);
    expect(posts[0]).toEqual({ slug: 'hello', title: 'In the PR', datePublished: '2026-12-01', draft: false, prUrl: openPr.url });
    expect(posts[2]?.error).toMatch(/^line 1/);
    const all = (await run('list_posts', { includeDrafts: true }, deps)).json<List>();
    expect(all.posts.map((p) => p.slug)).toContain('hidden');
  });

  it('reads the PR version when there is one, else base, and refuses unknown slugs', async () => {
    const { deps } = setup(fakeRepo(files, [openPr]));
    expect((await run('get_post', { slug: 'hello' }, deps)).text).toContain('In the PR');
    expect((await run('get_post', { slug: 'old' }, deps)).text).toBe(files['master:blog/content/posts/old.md']);
    expect((await run('get_post', { slug: 'missing' }, deps)).isError).toBe(true);
    expect((await run('get_post', { slug: '../x' }, deps)).isError).toBe(true);
  });
});

describe('draft_post', () => {
  it.each([
    ['invalid frontmatter', { frontmatter: { ...fm, slug: 'Bad Slug' }, body: 'x' }, 'slug'],
    ['an empty body', { frontmatter: fm, body: '  ' }, 'body'],
    ['a large body', { frontmatter: fm, body: 'é'.repeat(BODY_MAX_BYTES / 2 + 1) }, 'bytes'],
    ['a script tag', { frontmatter: fm, body: 'a <SCRIPT>x</script>' }, '<script'],
  ])('refuses %s without any client call', async (_label, args, expected) => {
    const { deps, repo } = setup();
    const r = await run('draft_post', args, deps);
    expect(r.isError).toBe(true);
    expect(r.text).toContain(expected);
    expect(clientCalls(repo)).toBe(0);
  });

  it('writes the serialized post on its branch and opens a PR', async () => {
    const { deps, repo } = setup();
    const r = await run('draft_post', { frontmatter: fm, body: 'Body' }, deps);
    expect(repo.ensureBranch).toHaveBeenCalledWith('blog/hello');
    const content = Buffer.from(serializePost({ ...fm, dateModified: fm.datePublished, draft: false }, 'Body')).toString('base64');
    expect(repo.putFile).toHaveBeenCalledWith('blog/content/posts/hello.md', 'blog/hello', content, 'Blog: draft hello', undefined);
    expect(repo.createPr).toHaveBeenCalledWith('blog/hello', 'Blog: Hello', expect.stringContaining('claude.ai'));
    expect(r.json()).toMatchObject({ branch: 'blog/hello', prNumber: 5, prUrl: openPr.url });
    expect(r.text).toContain('build gates');
  });

  it('updates the file and the open PR', async () => {
    const { deps, repo } = setup(fakeRepo({ 'blog/hello:blog/content/posts/hello.md': post() }, [openPr]));
    await run('draft_post', { frontmatter: fm, body: 'New', message: 'Fix typo' }, deps);
    expect(repo.putFile).toHaveBeenCalledWith(expect.any(String), 'blog/hello', expect.any(String), 'Fix typo', 'file-sha');
    expect(repo.updatePr).toHaveBeenCalledWith(5, 'Blog: Hello', expect.any(String));
    expect(repo.createPr).not.toHaveBeenCalled();
  });
});

describe('add_post_image', () => {
  const args = { slug: 'hello', url: 'https://images.example.test/a.png', alt: 'A [chart]' };

  it('commits the image under its hash and returns the snippet', async () => {
    const { deps, repo, fetchMock } = setup();
    const r = await run('add_post_image', args, deps);
    const name = `${createHash('sha256').update('png-bytes').digest('hex').slice(0, 12)}.png`;
    expect(repo.putFile).toHaveBeenCalledWith(
      `blog/content/images/${name}`,
      'blog/hello',
      Buffer.from('png-bytes').toString('base64'),
      'Blog: image for hello',
    );
    expect(r.json()).toEqual({ markdown: `![A \\[chart\\]](/images/${name})` });
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ redirect: 'error' });
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('does not rewrite an image that is already on the branch', async () => {
    const name = `${createHash('sha256').update('png-bytes').digest('hex').slice(0, 12)}.png`;
    const { deps, repo } = setup(fakeRepo({ [`blog/hello:blog/content/images/${name}`]: 'x' }));
    expect((await run('add_post_image', args, deps)).isError).toBe(false);
    expect(repo.putFile).not.toHaveBeenCalled();
  });

  it.each([
    '127.0.0.1',
    '10.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '192.168.1.1',
    '[::1]',
    '[fe80::1]',
    '[fd00::1]',
    '[::ffff:127.0.0.1]',
    'localhost',
  ])('refuses %s before fetching', async (host) => {
    const { deps, fetchMock } = setup();
    delete deps.lookup; // the real node:dns lookup, which needs no network for these
    const r = await run('add_post_image', { ...args, url: `https://${host}/a.png` }, deps);
    expect(r).toMatchObject({ isError: true, text: 'That host is not a public address.' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a name that resolves to any private address, or does not resolve', async () => {
    const { deps, fetchMock } = setup();
    deps.lookup = () => Promise.resolve([{ address: '93.184.215.14' }, { address: '10.0.0.1' }]);
    expect((await run('add_post_image', args, deps)).isError).toBe(true);
    deps.lookup = () => Promise.reject(new Error('ENOTFOUND'));
    expect((await run('add_post_image', args, deps)).isError).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a redirect to a private address', async () => {
    const { deps, repo, fetchMock } = setup();
    // What fetch does with a 302: rejects under redirect 'error', else follows it to the target's image.
    fetchMock.mockImplementation((_url, init) =>
      init?.redirect === 'error' ? Promise.reject(new TypeError('unexpected redirect to http://127.0.0.1/')) : Promise.resolve(image()),
    );
    expect((await run('add_post_image', args, deps)).isError).toBe(true);
    expect(repo.putFile).not.toHaveBeenCalled();
  });

  it.each([
    ['SVG', () => image('<svg/>', 'image/svg+xml'), 'Only PNG'],
    ['a declared size over 5 MB', () => image('x', 'image/png', { 'content-length': String(5 * 1024 * 1024 + 1) }), '5 MB'],
    ['a streamed size over 5 MB', () => image(new Uint8Array(5 * 1024 * 1024 + 1)), '5 MB'],
    ['an error status', () => new Response('', { status: 404 }), '404'],
    ['an empty file', () => image(''), 'empty'],
  ])('refuses %s', async (_label, response, expected) => {
    const { deps, repo } = setup(fakeRepo(), response);
    const r = await run('add_post_image', args, deps);
    expect(r.isError).toBe(true);
    expect(r.text).toContain(expected);
    expect(repo.putFile).not.toHaveBeenCalled();
  });

  it('accepts exactly 5 MB', async () => {
    const { deps } = setup(fakeRepo(), () => image(new Uint8Array(5 * 1024 * 1024), 'image/webp'));
    expect((await run('add_post_image', args, deps)).text).toContain('.webp');
  });

  it('asks for draft_post when the branch is missing, and refuses bad arguments', async () => {
    const { deps, repo, fetchMock } = setup();
    repo.branchExists.mockResolvedValue(false);
    expect((await run('add_post_image', args, deps)).text).toContain('draft_post first');
    for (const bad of [{ url: 'http://example.test/a.png' }, { url: 'nope' }, { alt: ' ' }, { slug: 'A' }]) {
      expect((await run('add_post_image', { ...args, ...bad }, deps)).isError).toBe(true);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('publish_post', () => {
  it('merges the re-read head, deletes the branch and returns the live URL', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(repo.checksOk).toHaveBeenCalledWith('head-sha');
    expect(repo.mergePr).toHaveBeenCalledWith(5, 'head-sha');
    expect(repo.deleteBranch).toHaveBeenCalledWith('blog/hello');
    expect(r.json()).toMatchObject({ mergeSha: 'merge-sha', liveUrl: 'https://tech.kingdavidconsulting.com/hello' });
    expect(r.text).toContain('few minutes');
  });

  it('never merges when a check is not successful, and names it', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.checksOk.mockResolvedValue(false);
    repo.pendingChecks.mockResolvedValue(['blog-build (in_progress)']);
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.isError).toBe(true);
    expect(r.text).toContain('blog-build (in_progress)');
    expect(repo.mergePr).toHaveBeenCalledTimes(0);
    expect(repo.deleteBranch).not.toHaveBeenCalled();
  });

  it('needs an open PR and a valid slug', async () => {
    const { deps, repo } = setup();
    expect((await run('publish_post', { slug: 'hello' }, deps)).isError).toBe(true);
    expect((await run('publish_post', {}, deps)).isError).toBe(true);
    expect(repo.mergePr).not.toHaveBeenCalled();
  });

  it('keeps the branch when the merge fails, and still reports a publish when only the branch removal fails', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.mergePr.mockRejectedValueOnce(Object.assign(new Error('moved'), { statusCode: 409 }));
    await expect(callBlogTool('publish_post', { slug: 'hello' }, deps)).rejects.toMatchObject({ statusCode: 409 });
    expect(repo.deleteBranch).not.toHaveBeenCalled();
    repo.deleteBranch.mockRejectedValue(new Error('no'));
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.isError).toBe(false);
    expect(r.text).toContain('could not be removed');
  });

  it('refuses a pull request that changes a file outside blog/content/, naming it', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.compareFiles.mockResolvedValue([
      { filename: 'blog/content/posts/x.md', status: 'added' },
      { filename: '.github/workflows/deploy.yml', status: 'modified' },
    ]);
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(repo.compareFiles).toHaveBeenCalledWith('master', 'head-sha');
    expect(r.isError).toBe(true);
    expect(r.text).toContain('nothing was merged');
    expect(r.text).toContain('.github/workflows/deploy.yml');
    expect(r.text).not.toContain('blog/content/posts/x.md');
    expect(repo.checksOk).not.toHaveBeenCalled();
    expect(repo.mergePr).not.toHaveBeenCalled();
    expect(repo.updateBranch).not.toHaveBeenCalled();
    expect(repo.deleteBranch).not.toHaveBeenCalled();
  });

  it.each([
    ['a rename from outside', { filename: 'blog/content/posts/x.md', previous_filename: 'api/src/x.ts' }, 'api/src/x.ts'],
    ['a rename to outside', { filename: 'api/src/y.ts', previous_filename: 'blog/content/posts/y.md' }, 'api/src/y.ts'],
    ['a .. segment', { filename: 'blog/content/../api/x.ts' }, 'blog/content/../api/x.ts'],
    ['a look-alike folder', { filename: 'blog/content-old/a.md' }, 'blog/content-old/a.md'],
  ])('refuses %s', async (_label, file, named) => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.compareFiles.mockResolvedValue([{ status: 'modified', ...file }]);
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.isError).toBe(true);
    expect(r.text).toContain(named);
    expect(repo.mergePr).not.toHaveBeenCalled();
  });

  it('names at most 10 outside paths', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.compareFiles.mockResolvedValue(Array.from({ length: 12 }, (_, i) => ({ filename: `out/f${i + 10}`, status: 'added' })));
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.text).toContain('out/f19');
    expect(r.text).not.toContain('out/f20');
    expect(r.text).toContain('and 2 more');
  });

  const images = (length: number) => Array.from({ length }, (_, i) => ({ filename: `blog/content/images/${i}.png`, status: 'added' }));

  it.each([300, 301])('refuses a list of %i files, which may have been cut off', async (length) => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.compareFiles.mockResolvedValue(images(length));
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.text).toContain('too many files');
    expect(repo.mergePr).not.toHaveBeenCalled();
  });

  it('checks a list of 299 files normally', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.compareFiles.mockResolvedValue(images(299));
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.isError).toBeFalsy();
    expect(repo.mergePr).toHaveBeenCalledWith(5, 'head-sha');
  });

  // The head goes S1 -> S2 -> S1: a list read by PR number would show S2's files, the compare of S1 never does.
  it.each([
    ['merges S1 when only S2 has an outside file', 'blog/content/posts/hello.md', 'api/src/x.ts', true],
    ['refuses S1 for its outside file when S2 has none', 'api/src/x.ts', 'blog/content/posts/hello.md', false],
  ])('%s', async (_label, inS1, inS2, merges) => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.getPr.mockResolvedValue({ ...openPr, sha: 's1', baseRef: 'master' });
    repo.compareFiles.mockImplementation((_base, head) => Promise.resolve([{ filename: head === 's1' ? inS1 : inS2, status: 'modified' }]));
    const listPrFiles = vi.fn(() => Promise.resolve([{ filename: inS2, status: 'modified' }]));
    Object.assign(repo, { listPrFiles });
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(repo.compareFiles).toHaveBeenCalledWith('master', 's1');
    expect(listPrFiles).not.toHaveBeenCalled();
    expect(r.isError ?? false).toBe(!merges);
    expect(repo.mergePr.mock.calls).toEqual(merges ? [[5, 's1']] : []);
  });

  const entry = (path: string, mode = '100644', type = 'blob') => ({ path, mode, type });
  const LINK = 'blog/content/posts/link.md';

  it.each([
    ['a symlink', entry(LINK, '120000'), `${LINK} (symlink)`],
    ['a submodule', entry(LINK, '160000', 'commit'), `${LINK} (submodule)`],
    ['a folder', entry(LINK, '040000', 'tree'), `${LINK} (tree)`],
    ['a file missing from the tree', entry('blog/content/posts/other.md'), `${LINK} (not found)`],
  ])('refuses %s, naming it', async (_label, found, named) => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.compareFiles.mockResolvedValue([{ filename: LINK, status: 'added' }]);
    repo.getTree.mockResolvedValue([found]);
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(repo.getTree).toHaveBeenCalledWith('head-sha');
    expect(r.isError).toBe(true);
    expect(r.text).toContain('nothing was merged');
    expect(r.text).toContain(named);
    expect(repo.mergePr).not.toHaveBeenCalled();
    expect(repo.updateBranch).not.toHaveBeenCalled();
    expect(repo.deleteBranch).not.toHaveBeenCalled();
  });

  it('refuses a rename whose old path is now a symlink', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.compareFiles.mockResolvedValue([{ filename: 'blog/content/posts/hello.md', previous_filename: LINK, status: 'renamed' }]);
    repo.getTree.mockResolvedValue([entry('blog/content/posts/hello.md'), entry(LINK, '120000')]);
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.text).toContain(`${LINK} (symlink)`);
    expect(repo.mergePr).not.toHaveBeenCalled();
  });

  it('publishes removals, renames and executable files, whose old paths are gone', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.compareFiles.mockResolvedValue([
      { filename: 'blog/content/posts/gone.md', status: 'removed' },
      { filename: 'blog/content/posts/new.md', previous_filename: 'blog/content/posts/old.md', status: 'renamed' },
    ]);
    repo.getTree.mockResolvedValue([entry('blog/content/posts/new.md', '100755')]);
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.isError).toBe(false);
    expect(repo.mergePr).toHaveBeenCalledWith(5, 'head-sha');
  });

  it('refuses when the tree cannot be listed in full', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.getTree.mockResolvedValue(null);
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.isError).toBe(true);
    expect(r.text).toContain('too large to check');
    expect(repo.mergePr).not.toHaveBeenCalled();
  });

  it('refuses when GitHub returns no file list', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.compareFiles.mockResolvedValue(null);
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.isError).toBe(true);
    expect(r.text).toBe('GitHub returned no file list for this pull request; nothing was merged.');
    expect(repo.mergePr).not.toHaveBeenCalled();
  });

  it('updates the branch instead of publishing when GitHub answers the merge with 405', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.mergePr.mockRejectedValue(Object.assign(new Error('behind'), { statusCode: 405 }));
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(repo.updateBranch).toHaveBeenCalledWith(5, 'head-sha');
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/updated from master and checks are re-running.*publish_post again/);
    expect(repo.mergePr).toHaveBeenCalledTimes(1);
    expect(repo.deleteBranch).not.toHaveBeenCalled();
  });

  it('updates without trying to merge when the pull request is behind', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.getPr.mockResolvedValue({ ...openPr, sha: 'head-sha', baseRef: 'master', mergeableState: 'behind' });
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(repo.updateBranch).toHaveBeenCalledWith(5, 'head-sha');
    expect(r.text).toContain('checks are re-running');
    expect(repo.mergePr).not.toHaveBeenCalled();
  });

  it('says the branch conflicts when it cannot be updated', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.mergePr.mockRejectedValue(Object.assign(new Error('behind'), { statusCode: 405 }));
    repo.updateBranch.mockRejectedValue(Object.assign(new Error('conflict'), { statusCode: 422 }));
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.isError).toBe(true);
    expect(r.text).toContain('behind master');
    expect(r.text).toContain('conflict');
    expect(r.text).toContain('on the pull request');
    expect(repo.deleteBranch).not.toHaveBeenCalled();
  });

  it('reports the status when the update fails for another reason', async () => {
    const { deps, repo } = setup(fakeRepo({}, [openPr]));
    repo.getPr.mockResolvedValue({ ...openPr, sha: 'head-sha', baseRef: 'master', mergeableState: 'behind' });
    repo.updateBranch.mockRejectedValue(Object.assign(new Error('boom'), { statusCode: 500 }));
    const r = await run('publish_post', { slug: 'hello' }, deps);
    expect(r.isError).toBe(true);
    expect(r.text).toBe('Could not update the branch from master (HTTP 500); update it on the pull request, then publish again.');
    expect(repo.mergePr).not.toHaveBeenCalled();
  });
});
