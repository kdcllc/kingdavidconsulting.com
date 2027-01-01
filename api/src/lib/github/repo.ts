// GitHub REST client for the blog content of one repository. Writes are limited to the blog content folders.
import { IMAGES_DIR, POSTS_DIR } from '../../shared/blogPost.js';
import { GITHUB_API, GITHUB_HEADERS } from './app.js';

const WRITABLE = [`${POSTS_DIR}/`, `${IMAGES_DIR}/`];
const PAGE_SIZE = 100;
/** GitHub lists at most this many changed files of a commit comparison, with no total count. */
export const COMPARE_FILES_MAX = 300;

export interface PullRequest {
  number: number;
  url: string;
  /** Head branch name. */
  head: string;
  /** Head commit. */
  sha: string;
  /** GitHub's `mergeable_state`; only `getPr` reports it. */
  mergeableState?: string;
}

export interface ChangedFile {
  filename: string;
  status: string;
  /** The old path of a renamed file. */
  previous_filename?: string;
}

export interface TreeEntry {
  path: string;
  /** Git file mode: `120000` is a symlink, `160000` a submodule. */
  mode: string;
  type: string;
}

export interface RepoClient {
  readonly base: string;
  listDir(path: string, ref: string): Promise<{ name: string; path: string }[]>;
  getFile(path: string, ref: string): Promise<{ text: string; sha: string } | null>;
  branchExists(name: string): Promise<boolean>;
  ensureBranch(name: string): Promise<void>;
  putFile(path: string, branch: string, contentBase64: string, message: string, sha?: string): Promise<void>;
  findOpenPr(head: string): Promise<PullRequest | null>;
  /** Open pull requests whose head branch is in this repository (forks are left out). */
  listOpenPrs(): Promise<PullRequest[]>;
  createPr(head: string, title: string, body: string): Promise<PullRequest>;
  updatePr(number: number, title: string, body: string): Promise<void>;
  getPr(number: number): Promise<PullRequest & { baseRef: string }>;
  /** The files changed on `head` since its merge base with `base`. A list of `COMPARE_FILES_MAX` may be cut off. */
  /** `null` when the answer has no file list. */
  compareFiles(base: string, head: string): Promise<ChangedFile[] | null>;
  /** Every entry of the commit's tree; `null` when GitHub did not list all of it. */
  getTree(sha: string): Promise<TreeEntry[] | null>;
  /** Merges the base branch into the pull request's branch, if its head is still `sha`. */
  updateBranch(number: number, sha: string): Promise<void>;
  checksOk(sha: string): Promise<boolean>;
  /** Why `checksOk` is false: the pending or failed checks. Empty when it is true. */
  pendingChecks(sha: string): Promise<string[]>;
  mergePr(number: number, sha: string): Promise<{ sha: string }>;
  deleteBranch(name: string): Promise<void>;
}

interface RawPr {
  number: number;
  html_url: string;
  head: { ref: string; sha: string; repo: { full_name: string } | null };
  mergeable_state?: string;
}

interface CheckRun {
  name: string;
  status: string;
  conclusion: string | null;
}

const toPr = (p: RawPr): PullRequest => ({
  number: p.number,
  url: p.html_url,
  head: p.head.ref,
  sha: p.head.sha,
  ...(p.mergeable_state === undefined ? {} : { mergeableState: p.mergeable_state }),
});
const encodePath = (path: string): string => path.split('/').map(encodeURIComponent).join('/');

function assertWritable(path: string): void {
  const segments = path.split('/');
  const clean = segments.every((s) => s !== '' && s !== '.' && s !== '..');
  if (!clean || !WRITABLE.some((prefix) => path.startsWith(prefix))) throw new Error('path is outside the blog content folders');
}

export function createRepoClient(options: {
  owner: string;
  repo: string;
  base: string;
  token: () => Promise<string>;
  fetch: typeof fetch;
}): RepoClient {
  const { owner, repo, base } = options;
  const root = `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  /** `null` for a 404 when `allowMissing`; any other failure throws with only the status. */
  async function request<T>(method: string, url: string, body?: unknown, allowMissing = false): Promise<T | null> {
    const res = await options.fetch(`${root}${url}`, {
      method,
      headers: { ...GITHUB_HEADERS, Authorization: `Bearer ${await options.token()}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (allowMissing && res.status === 404) return null;
    if (!res.ok) throw Object.assign(new Error(`GitHub request failed: ${res.status}`), { statusCode: res.status });
    return res.status === 204 ? null : ((await res.json()) as T);
  }
  const call = async <T>(method: string, url: string, body?: unknown): Promise<T> => (await request<T>(method, url, body)) as T;

  const contents = (path: string, ref: string): string => `/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`;
  const branchRef = (name: string) => request<{ object: { sha: string } }>('GET', `/git/ref/heads/${encodePath(name)}`, undefined, true);
  const isOwn = (p: RawPr): boolean => p.head.repo?.full_name.toLowerCase() === `${owner}/${repo}`.toLowerCase();
  const openPulls = (query: string): Promise<RawPr[]> =>
    call<RawPr[]>('GET', `/pulls?state=open&base=${encodeURIComponent(base)}&per_page=${PAGE_SIZE}${query}`);

  async function checkRuns(sha: string): Promise<CheckRun[]> {
    const runs: CheckRun[] = [];
    for (let page = 1; ; page += 1) {
      const r = await call<{ total_count: number; check_runs: CheckRun[] }>(
        'GET',
        `/commits/${encodeURIComponent(sha)}/check-runs?per_page=${PAGE_SIZE}&page=${page}`,
      );
      runs.push(...r.check_runs);
      if (r.check_runs.length === 0 || runs.length >= r.total_count) return runs;
    }
  }

  async function pendingChecks(sha: string): Promise<string[]> {
    const combined = await call<{ state: string; statuses: { context: string; state: string }[] }>(
      'GET',
      `/commits/${encodeURIComponent(sha)}/status?per_page=${PAGE_SIZE}`,
    );
    const problems: string[] = [];
    if (combined.statuses.length > 0 && combined.state !== 'success') {
      const bad = combined.statuses.filter((s) => s.state !== 'success').map((s) => `${s.context} (${s.state})`);
      problems.push(...(bad.length > 0 ? bad : [`combined status (${combined.state})`]));
    }
    const runs = await checkRuns(sha);
    if (runs.length === 0) problems.push('no check runs yet');
    for (const run of runs) {
      if (run.status !== 'completed') problems.push(`${run.name} (${run.status})`);
      else if (!['success', 'skipped', 'neutral'].includes(run.conclusion ?? '')) {
        problems.push(`${run.name} (${run.conclusion ?? 'no conclusion'})`);
      }
    }
    return problems;
  }

  return {
    base,
    async listDir(path, ref) {
      const entries = await request<{ name: string; path: string; type: string }[]>('GET', contents(path, ref), undefined, true);
      return (entries ?? []).filter((e) => e.type === 'file').map(({ name, path: p }) => ({ name, path: p }));
    },
    async getFile(path, ref) {
      const file = await request<{ content: string; sha: string }>('GET', contents(path, ref), undefined, true);
      return file ? { text: Buffer.from(file.content, 'base64').toString('utf8'), sha: file.sha } : null;
    },
    async branchExists(name) {
      return (await branchRef(name)) !== null;
    },
    async ensureBranch(name) {
      if (await branchRef(name)) return;
      const head = await branchRef(base);
      if (!head) throw Object.assign(new Error('base branch not found'), { statusCode: 404 });
      await call('POST', '/git/refs', { ref: `refs/heads/${name}`, sha: head.object.sha });
    },
    async putFile(path, branch, contentBase64, message, sha) {
      assertWritable(path);
      await call('PUT', `/contents/${encodePath(path)}`, { message, content: contentBase64, branch, ...(sha ? { sha } : {}) });
    },
    async findOpenPr(head) {
      const found = (await openPulls(`&head=${encodeURIComponent(`${owner}:${head}`)}`)).find((p) => p.head.ref === head && isOwn(p));
      return found ? toPr(found) : null;
    },
    async listOpenPrs() {
      return (await openPulls('')).filter(isOwn).map(toPr);
    },
    async createPr(head, title, body) {
      return toPr(await call<RawPr>('POST', '/pulls', { title, head, base, body }));
    },
    async updatePr(number, title, body) {
      await call('PATCH', `/pulls/${number}`, { title, body });
    },
    async getPr(number) {
      const raw = await call<RawPr & { base: { ref: string } }>('GET', `/pulls/${number}`);
      return { ...toPr(raw), baseRef: raw.base.ref };
    },
    async compareFiles(base, head) {
      // Every changed file is on the first page; later pages only add commits.
      const { files } = await call<{ files?: ChangedFile[] }>('GET', `/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}`);
      if (!Array.isArray(files)) return null;
      return files.map(({ filename, status, previous_filename }) => ({
        filename,
        status,
        ...(previous_filename === undefined ? {} : { previous_filename }),
      }));
    },
    async getTree(sha) {
      const { tree, truncated } = await call<{ tree?: TreeEntry[]; truncated?: boolean }>(
        'GET',
        `/git/trees/${encodeURIComponent(sha)}?recursive=1`,
      );
      if (truncated || !Array.isArray(tree)) return null;
      return tree.map(({ path, mode, type }) => ({ path, mode, type }));
    },
    async updateBranch(number, sha) {
      await call('PUT', `/pulls/${number}/update-branch`, { expected_head_sha: sha });
    },
    async checksOk(sha) {
      return (await pendingChecks(sha)).length === 0;
    },
    pendingChecks,
    async mergePr(number, sha) {
      const merged = await call<{ sha: string }>('PUT', `/pulls/${number}/merge`, { sha, merge_method: 'squash' });
      return { sha: merged.sha };
    },
    async deleteBranch(name) {
      await call('DELETE', `/git/refs/heads/${encodePath(name)}`);
    },
  };
}
