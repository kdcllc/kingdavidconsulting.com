// Guards app/vite.config.ts: the node project has no setup file, so it must restore mocks
// and stubbed globals between tests by itself. The two tests depend on running in order.
import { describe, expect, it, vi } from 'vitest';

const target = { value: () => 'real' };

describe('node project auto-cleanup', () => {
  it('lets a test stub a global and spy on a method', () => {
    vi.stubGlobal('kdcProbe', 'stubbed');
    vi.spyOn(target, 'value').mockReturnValue('mocked');
    expect((globalThis as { kdcProbe?: string }).kdcProbe).toBe('stubbed');
    expect(target.value()).toBe('mocked');
  });

  it('has both undone in the next test', () => {
    expect((globalThis as { kdcProbe?: string }).kdcProbe).toBeUndefined();
    expect(target.value()).toBe('real');
  });
});
