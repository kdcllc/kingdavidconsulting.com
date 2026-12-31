import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BLOG_ORIGIN } from '../../api/src/shared/blogPost';
import { BuildError } from './content';
import { escapeHtml } from './escape';

// Visual style copied from app/scripts/og-images.mjs.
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
const LOGO_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'assets/site-logo-large.png');

/** Greedy word wrap; long words are split and text past the last line is cut with an ellipsis. */
export function wrap(title: string): string[] {
  const words = title
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((word) => word.match(new RegExp(`.{1,${MAX_LINE_CHARS}}`, 'gu')) ?? []);
  const lines: string[] = [];
  for (const word of words) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= MAX_LINE_CHARS) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length <= MAX_LINES) return lines;
  const kept = lines.slice(0, MAX_LINES);
  kept[MAX_LINES - 1] = `${(kept[MAX_LINES - 1] ?? '').slice(0, MAX_LINE_CHARS - 1).trimEnd()}…`;
  return kept;
}

function svg(title: string): string {
  const lines = wrap(title)
    .map((line, i) => `<text x="80" y="${330 + i * 76}" font-size="56" font-weight="bold" fill="${CREAM}">${escapeHtml(line)}</text>`)
    .join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="${FONT}">
<rect width="${WIDTH}" height="${HEIGHT}" fill="${BACKGROUND}"/>
<rect y="${HEIGHT - 12}" width="${WIDTH}" height="12" fill="${GOLD}"/>
${lines}
<text x="80" y="570" font-size="28" fill="${GOLD}">${new URL(BLOG_ORIGIN).host}</text>
</svg>`;
}

/** The logo is grey on transparent: keep its alpha and paint it cream for the dark background. */
async function creamLogo(): Promise<Buffer> {
  const { data, info } = await sharp(LOGO_FILE).resize({ width: LOGO.width }).ensureAlpha().png().toBuffer({ resolveWithObject: true });
  return sharp({ create: { width: info.width, height: info.height, channels: 4, background: CREAM } })
    .composite([{ input: data, blend: 'dest-in' }])
    .png()
    .toBuffer();
}

export async function ogImage(title: string): Promise<Buffer> {
  const png = await sharp(Buffer.from(svg(title)))
    .composite([{ input: await creamLogo(), left: LOGO.left, top: LOGO.top }])
    .png({ palette: true })
    .toBuffer();
  if (png.length > MAX_BYTES) throw new BuildError(`share image for "${title}" is ${png.length} bytes, over ${MAX_BYTES}`);
  return png;
}
