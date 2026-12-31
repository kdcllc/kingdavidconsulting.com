import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { PAGES_DIR, parsePost, POSTS_DIR, validateFrontmatter, type PostFrontmatter } from '../../api/src/shared/blogPost';

/** A failure that stops the build; the CLI prints it as `blog build: <message>`. */
export class BuildError extends Error {}

export interface Entry {
  file: string;
  fm: PostFrontmatter;
  body: string;
}

export interface Content {
  /** Non-draft, newest first. */
  posts: Entry[];
  /** Non-draft, by slug. */
  pages: Entry[];
  imagesDir: string;
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

async function readEntries(dir: string): Promise<Entry[]> {
  let names: string[];
  try {
    names = await readdir(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  const entries: Entry[] = [];
  const errors: string[] = [];
  for (const name of names.filter((n) => n.endsWith('.md')).sort(compare)) {
    const file = path.join(dir, name);
    const parsed = parsePost(await readFile(file, 'utf8'));
    if (!parsed.ok) {
      errors.push(`${file}: frontmatter: ${parsed.error}`);
      continue;
    }
    const checked = validateFrontmatter(parsed.data);
    if (!checked.ok) {
      errors.push(...checked.errors.map(({ field, message }) => `${file}: ${field}: ${message}`));
      continue;
    }
    if (checked.value.slug !== name.slice(0, -'.md'.length)) {
      errors.push(`${file}: slug: must equal the file name`);
      continue;
    }
    entries.push({ file, fm: checked.value, body: parsed.body });
  }
  if (errors.length > 0) throw new BuildError(errors.join('\nblog build: '));
  return entries.filter((entry) => !entry.fm.draft);
}

/** Read and validate `<root>/posts` and `<root>/pages`; images are in `<root>/images`. */
export async function loadContent(root: string): Promise<Content> {
  const rootStat = await stat(root).catch(() => null);
  if (!rootStat?.isDirectory()) throw new BuildError(`${root}: content: directory not found`);
  const posts = await readEntries(path.join(root, path.basename(POSTS_DIR)));
  const pages = await readEntries(path.join(root, path.basename(PAGES_DIR)));
  posts.sort((a, b) => compare(b.fm.datePublished, a.fm.datePublished) || compare(a.fm.slug, b.fm.slug));
  return { posts, pages, imagesDir: path.join(root, 'images') };
}
