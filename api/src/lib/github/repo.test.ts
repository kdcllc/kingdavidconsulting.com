// Repo client against a mocked fetch (no network).
import { describe, expect, it, vi } from 'vitest';
import { createRepoClient } from './repo.js';

type Route = (url: string, method: string, body: unknown) => Response | undefined;

function client(route: Route) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    const path = url.replace('https://api.github.com/repos/o/r', '');
    return Promise.resolve(route(path, init?.method ?? 'GET', body) ?? new Response('', { status: 404 }));
  });
  const token = vi.fn(() => Promise.resolve('t'));
  const repo = createRepoClient({ owner: 'o', repo: 'r', base: 'master', token, fetch: fetchMock as unknown as typeof fetch });
  const calls = () =>
    fetchMock.mock.calls.map(([url, init]) => ({
      method: init?.method,
      path: url.replace('https://api.github.com/repos/o/r', ''),
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
    }));
  return { repo, fetchMock, token, calls };
}

const pr = (number: number, ref: string, fullName: string | null = 'o/r') => ({
  number,
  html_url: `https://github.test/pull/${number}`,
  head: { ref, sha: `sha${number}`, repo: fullName ? { full_name: fullName } : null },
  base: { ref: 'master', sha: 'base-sha' },
});

describe('checksOk', () => {
  const run = (status: string, conclusion: string | null, name = 'build') => ({ name, status, conclusion });
  const noStatus = { state: 'pending', statuses: [] };
  const status = (state: string) => ({ state, statuses: [{ context: 'ci/legacy', state }] });
  const cases: [string, { state: string; statuses: unknown[] }, unknown[], boolean][] = [
    ['success and skipped', noStatus, [run('completed', 'success'), run('completed', 'skipped')], true],
    ['neutral with a successful status', status('success'), [run('completed', 'neutral')], true],
    ['a pending check run', noStatus, [run('completed', 'success'), run('in_progress', null)], false],
    ['a failed check run', noStatus, [run('completed', 'failure')], false],
    ['a cancelled check run', noStatus, [run('completed', 'cancelled')], false],
    ['no check runs', noStatus, [], false],
    ['a failed status', status('failure'), [run('completed', 'success')], false],
    ['a pending status', status('pending'), [run('completed', 'success')], false],
  ];

  it.each(cases)('%s', async (_label, combined, runs, expected) => {
    const { repo } = client((path) => {
      if (path.startsWith('/commits/abc/status')) return Response.json(combined);
      if (path.startsWith('/commits/abc/check-runs')) return Response.json({ total_count: runs.length, check_runs: runs });
      return undefined;
    });
    expect(await repo.checksOk('abc')).toBe(expected);
    expect((await repo.pendingChecks('abc')).length === 0).toBe(expected);
  });

  it('reads every page of check runs', async () => {
    const { repo } = client((path) => {
      if (path.includes('/status')) return Response.json(noStatus);
      const second = path.endsWith('&page=2');
      return Response.json({ total_count: 2, check_runs: [second ? run('completed', 'failure', 'late') : run('completed', 'success')] });
    });
    expect(await repo.pendingChecks('abc')).toEqual(['late (failure)']);
  });
});

describe('writes', () => {
  it.each([
    'app/src/App.tsx',
    '.github/workflows/x.yml',
    'blog/content/pages/a.md',
    'blog/content/posts/../../../x',
    'blog/content/posts/',
  ])('refuses %s before any network call', async (path) => {
    const { repo, fetchMock, token } = client(() => Response.json({}));
    await expect(repo.putFile(path, 'blog/a', 'eA==', 'm')).rejects.toThrow('outside the blog content folders');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(token).not.toHaveBeenCalled();
  });

  it('puts posts and images on the branch, with the sha when updating', async () => {
    const { repo, calls } = client(() => Response.json({}));
    await repo.putFile('blog/content/posts/a.md', 'blog/a', 'eA==', 'm', 'old');
    await repo.putFile('blog/content/images/a.png', 'blog/a', 'eA==', 'm');
    expect(calls()).toEqual([
      { method: 'PUT', path: '/contents/blog/content/posts/a.md', body: { message: 'm', content: 'eA==', branch: 'blog/a', sha: 'old' } },
      { method: 'PUT', path: '/contents/blog/content/images/a.png', body: { message: 'm', content: 'eA==', branch: 'blog/a' } },
    ]);
  });

  it('squash merges with the expected head sha, and deletes a branch', async () => {
    const { repo, calls } = client((_path, method) =>
      method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({ sha: 'merged' }),
    );
    expect(await repo.mergePr(7, 'head')).toEqual({ sha: 'merged' });
    await repo.deleteBranch('blog/a');
    expect(calls()).toEqual([
      { method: 'PUT', path: '/pulls/7/merge', body: { sha: 'head', merge_method: 'squash' } },
      { method: 'DELETE', path: '/git/refs/heads/blog/a', body: undefined },
    ]);
  });

  it('creates a branch from the base head only when it is missing', async () => {
    const { repo, calls } = client((path, method) => {
      if (method === 'POST') return Response.json({});
      return path === '/git/ref/heads/master' || path === '/git/ref/heads/blog/old'
        ? Response.json({ object: { sha: 'base' } })
        : undefined;
    });
    await repo.ensureBranch('blog/old');
    expect(calls().filter((c) => c.method === 'POST')).toEqual([]);
    await repo.ensureBranch('blog/new');
    expect(calls().at(-1)).toEqual({ method: 'POST', path: '/git/refs', body: { ref: 'refs/heads/blog/new', sha: 'base' } });
    expect(await repo.branchExists('blog/old')).toBe(true);
    expect(await repo.branchExists('blog/new')).toBe(false);
  });
});

describe('reads', () => {
  it('lists files and decodes content, treating 404 as absent', async () => {
    const { repo } = client((path) => {
      if (path === '/contents/blog/content/posts?ref=blog%2Fa') {
        return Response.json([
          { name: 'a.md', path: 'blog/content/posts/a.md', type: 'file' },
          { name: 'sub', path: 'blog/content/posts/sub', type: 'dir' },
        ]);
      }
      if (path.startsWith('/contents/blog/content/posts/a.md')) {
        return Response.json({ content: Buffer.from('héllo').toString('base64'), sha: 's' });
      }
      return undefined;
    });
    expect(await repo.listDir('blog/content/posts', 'blog/a')).toEqual([{ name: 'a.md', path: 'blog/content/posts/a.md' }]);
    expect(await repo.listDir('blog/content/posts', 'gone')).toEqual([]);
    expect(await repo.getFile('blog/content/posts/a.md', 'master')).toEqual({ text: 'héllo', sha: 's' });
    expect(await repo.getFile('blog/content/posts/b.md', 'master')).toBeNull();
  });

  it('reads pull requests, ignoring those from forks, and creates and updates them', async () => {
    const { repo, calls } = client((path, method) => {
      if (method === 'POST') return Response.json(pr(9, 'blog/n'));
      if (method === 'PATCH' || path === '/pulls/1') return Response.json(pr(1, 'blog/a'));
      return Response.json([pr(3, 'blog/a', 'evil/r'), pr(4, 'blog/a', null), pr(1, 'blog/a')]);
    });
    const one = { number: 1, url: 'https://github.test/pull/1', head: 'blog/a', sha: 'sha1' };
    expect(await repo.findOpenPr('blog/a')).toEqual(one);
    expect(await repo.findOpenPr('blog/zz')).toBeNull();
    expect(await repo.listOpenPrs()).toEqual([one]);
    expect(await repo.getPr(1)).toEqual({ ...one, baseRef: 'master' });
    expect((await repo.createPr('blog/n', 't', 'b')).number).toBe(9);
    await repo.updatePr(1, 't2', 'b2');
    expect(calls()[0]?.path).toBe('/pulls?state=open&base=master&per_page=100&head=o%3Ablog%2Fa');
    expect(calls().at(-1)).toEqual({ method: 'PATCH', path: '/pulls/1', body: { title: 't2', body: 'b2' } });
  });

  it('lists the files changed between two commits, with the old path of a rename', async () => {
    const { repo, calls } = client(() =>
      Response.json({
        files: [
          { filename: 'a', status: 'added', patch: '@@' },
          { filename: 'new', previous_filename: 'old', status: 'renamed' },
        ],
      }),
    );
    expect(await repo.compareFiles('master', 'head-sha')).toEqual([
      { filename: 'a', status: 'added' },
      { filename: 'new', previous_filename: 'old', status: 'renamed' },
    ]);
    expect(calls()).toEqual([{ method: 'GET', path: '/compare/master...head-sha' }]);
  });

  it('reports a compare answer without a file list as null', async () => {
    const { repo } = client(() => Response.json({ status: 'ahead' }));
    expect(await repo.compareFiles('master', 'head-sha')).toBeNull();
  });

  it('reads the whole tree of a commit', async () => {
    const entry = { path: 'blog/content/posts/a.md', mode: '100644', type: 'blob' };
    const { repo, calls } = client(() => Response.json({ tree: [{ ...entry, sha: 'x' }], truncated: false }));
    expect(await repo.getTree('head-sha')).toEqual([entry]);
    expect(calls()).toEqual([{ method: 'GET', path: '/git/trees/head-sha?recursive=1' }]);
  });

  it.each([
    ['truncated', { tree: [], truncated: true }],
    ['missing', {}],
  ])('reports a %s tree as null', async (_label, answer) => {
    const { repo } = client(() => Response.json(answer));
    expect(await repo.getTree('head-sha')).toBeNull();
  });

  it('updates a branch pinned to its head, and reports the mergeable state', async () => {
    const { repo, calls } = client((_path, method) =>
      method === 'PUT' ? Response.json({}, { status: 202 }) : Response.json({ ...pr(1, 'blog/a'), mergeable_state: 'behind' }),
    );
    await repo.updateBranch(7, 'head');
    expect(calls()).toEqual([{ method: 'PUT', path: '/pulls/7/update-branch', body: { expected_head_sha: 'head' } }]);
    expect((await repo.getPr(1)).mergeableState).toBe('behind');
  });

  it('fails with only the status', async () => {
    const { repo } = client(() => new Response('secret detail', { status: 500 }));
    await expect(repo.getPr(1)).rejects.toMatchObject({ statusCode: 500, message: 'GitHub request failed: 500' });
  });
});
