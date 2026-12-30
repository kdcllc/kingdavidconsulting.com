import { describe, expect, it } from 'vitest';
import { addModulePreload } from '../../scripts/prerender-lib.mjs';

describe('addModulePreload', () => {
  const html = '<head></head>';

  it('links the one chunk of the module', () => {
    expect(addModulePreload(html, ['HomePage-Ab_-1234.js', 'HomePage-Ab_-1234.css'], 'HomePage')).toContain(
      '<link rel="modulepreload" crossorigin href="/assets/HomePage-Ab_-1234.js">',
    );
  });

  it.each([[[]], [['HomePage-aaaaaaaa.js', 'HomePage-bbbbbbbb.js']]])('fails the build for %j', (assets) => {
    expect(() => addModulePreload(html, assets, 'HomePage')).toThrow('expected one chunk for HomePage');
  });
});
