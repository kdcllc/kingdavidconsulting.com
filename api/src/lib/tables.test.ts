import { describe, expect, it, vi } from 'vitest';
import { ensureTable } from './tables.js';

const failing = (err: unknown) => ({ createTable: vi.fn().mockRejectedValue(err) });

describe('ensureTable', () => {
  it('does not log when createTable succeeds', async () => {
    const log = vi.fn();
    const table = { createTable: vi.fn().mockResolvedValue({}) };
    await ensureTable(table, 'leads', log);
    expect(table.createTable).toHaveBeenCalledTimes(1);
    expect(log).not.toHaveBeenCalled();
  });

  it('logs the statusCode on failure', async () => {
    const log = vi.fn();
    await ensureTable(failing({ statusCode: 403, code: 'X', name: 'Y' }), 'leads', log);
    expect(log).toHaveBeenCalledWith('createTable leads failed', 403);
  });

  it('logs the code when there is no statusCode', async () => {
    const log = vi.fn();
    await ensureTable(failing({ code: 'AuthFailed', name: 'Y' }), 'auth', log);
    expect(log).toHaveBeenCalledWith('createTable auth failed', 'AuthFailed');
  });

  it('logs the name when there is no statusCode or code', async () => {
    const log = vi.fn();
    await ensureTable(failing(new TypeError('boom')), 'nonces', log);
    expect(log).toHaveBeenCalledWith('createTable nonces failed', 'TypeError');
  });

  it('never throws, even for non-object rejections', async () => {
    const log = vi.fn();
    await expect(ensureTable(failing('nope'), 't', log)).resolves.toBeUndefined();
    await expect(ensureTable(failing(null), 't', log)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledTimes(2);
  });
});

describe('ensureTable boundaries', () => {
  it('awaits createTable before resolving', async () => {
    let done = false;
    const table = {
      createTable: () =>
        new Promise((r) => {
          setTimeout(() => {
            done = true;
            r({});
          }, 5);
        }),
    };
    await ensureTable(table, 't', vi.fn());
    expect(done).toBe(true);
  });

  it('logs undefined detail for an empty error object', async () => {
    const log = vi.fn();
    await ensureTable(failing({}), 'x', log);
    expect(log).toHaveBeenCalledWith('createTable x failed', undefined);
  });
});
