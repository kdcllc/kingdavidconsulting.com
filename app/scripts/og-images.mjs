// Build-time share images: run after scripts/prerender.mjs. Writes the 1200x630 PNG named by each indexable
// route's og:image (except `/` and routes that use og-default.png) under dist/.
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WIDTH = 1200;
const HEIGHT = 630;
const MAX_LINE_CHARS = 28;
const MAX_LINES = 3;
const MAX_BYTES = 200 * 1024;
const BACKGROUND = '#3c2f2a';
const CREAM = '#f7edd9';
const GOLD = '#c9a15b';
const FONT = "'DejaVu Sans', Arial, sans-serif";
const LOGO = { left: 80, top: 64, width: 250 };

const escapeXml = (value) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

// Greedy word wrap. A word longer than a line is split; text past the last line is cut with an ellipsis.
function wrap(title) {
  const words = title
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((word) => word.match(new RegExp(`.{1,${MAX_LINE_CHARS}}`, 'gu')));
  const lines = [];
  for (const word of words) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= MAX_LINE_CHARS) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length <= MAX_LINES) return lines;
  const kept = lines.slice(0, MAX_LINES);
  kept[MAX_LINES - 1] = `${kept[MAX_LINES - 1].slice(0, MAX_LINE_CHARS - 1).trimEnd()}…`;
  return kept;
}

/** Share image without the logo, which is composited on top when the PNG is rendered. */
export function ogSvg({ title }) {
  const lines = wrap(title)
    .map((line, i) => `<text x="80" y="${330 + i * 76}" font-size="56" font-weight="bold" fill="${CREAM}">${escapeXml(line)}</text>`)
    .join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="${FONT}">
<rect width="${WIDTH}" height="${HEIGHT}" fill="${BACKGROUND}"/>
<rect y="${HEIGHT - 12}" width="${WIDTH}" height="12" fill="${GOLD}"/>
${lines}
<text x="80" y="570" font-size="28" fill="${GOLD}">kingdavidconsulting.com</text>
</svg>`;
}

async function main() {
  const { default: sharp } = await import('sharp');
  const { parse } = await import('node-html-parser');
  const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dist = path.join(appRoot, 'dist');

  // The logo is grey on transparent: keep its alpha and paint it cream for the dark background.
  const { data, info } = await sharp(path.join(appRoot, 'public/images/logos/site-logo-large.png'))
    .resize({ width: LOGO.width })
    .ensureAlpha()
    .png()
    .toBuffer({ resolveWithObject: true });
  const logo = await sharp({ create: { width: info.width, height: info.height, channels: 4, background: CREAM } })
    .composite([{ input: data, blend: 'dest-in' }])
    .png()
    .toBuffer();

  // The sitemap lists exactly the prerendered indexable routes.
  const sitemap = await readFile(path.join(dist, 'sitemap.xml'), 'utf8');
  const routes = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).filter((p) => p !== '/');
  if (!routes.length) throw new Error('dist/sitemap.xml lists no routes');

  let written = 0;
  for (const route of routes) {
    const head = parse(await readFile(path.join(dist, route, 'index.html'), 'utf8'));
    const meta = (property) => head.querySelector(`meta[property="${property}"]`)?.getAttribute('content') ?? '';
    const title = meta('og:title').trim();
    if (!title) throw new Error(`${route}: empty og:title`);
    const image = meta('og:image');
    const imagePath = image ? new URL(image).pathname : '';
    if (imagePath === '/images/og-default.png') continue;
    if (!imagePath.startsWith('/images/og/') || !imagePath.endsWith('.png')) {
      throw new Error(`${route}: og:image "${image}" is neither under /images/og/ nor og-default.png`);
    }
    const file = path.join(dist, imagePath);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(
      file,
      await sharp(Buffer.from(ogSvg({ title })))
        .composite([{ input: logo, left: LOGO.left, top: LOGO.top }])
        .png({ palette: true })
        .toBuffer(),
    );
    const { size } = await stat(file);
    if (size > MAX_BYTES) throw new Error(`${route}: ${imagePath} is ${size} bytes, over ${MAX_BYTES}`);
    written += 1;
  }
  console.log(`og-images: wrote ${written} images`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (error) {
    console.error(`og-images: ${error.message}`);
    process.exitCode = 1;
  }
}
