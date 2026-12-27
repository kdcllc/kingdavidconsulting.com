import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clientLogos } from './clientLogos';

const publicDir = resolve(__dirname, '../../public');
const manifest = JSON.parse(readFileSync(resolve(publicDir, 'images/clients-logos/logos.json'), 'utf8')) as Record<string, unknown>[];

describe('clientLogos', () => {
  it('has the same entries, in order, as logos.json', () => {
    expect(clientLogos).toEqual(manifest.map(({ name, alt, src, width, height }) => ({ name, alt, src, width, height })));
  });

  it('points at image files that exist', () => {
    for (const logo of clientLogos) expect(existsSync(resolve(publicDir, logo.src.slice(1))), logo.src).toBe(true);
  });
});
