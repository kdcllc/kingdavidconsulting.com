// Unit tests for the OAuth token store's record parsing (in-memory table, no Azure, no network).
import { describe, expect, it } from 'vitest';
import { createAuthStore, hashToken, type AuthTableLike } from './store.js';

const NOW = 1_800_000_000_000;
const record = { userId: 'u1', clientId: 'c1', redirectUri: 'https://claude.ai/cb', resource: 'r', scope: 's', expiresAt: NOW + 1000 };

async function setup(data: unknown) {
  const key = await hashToken('tok');
  const entity = { partitionKey: 'access', rowKey: key, data };
  const table: AuthTableLike = {
    getEntity() {
      return Promise.resolve({ ...entity });
    },
    async upsertEntity() {},
    async deleteEntity() {},
  };
  return createAuthStore(table);
}

describe('auth store record parsing', () => {
  it('reads a well-formed record', async () => {
    const store = await setup(JSON.stringify({ ...record, codeChallenge: 'cc', state: 'st' }));
    expect(await store.get('access', 'tok', NOW)).toEqual({ ...record, codeChallenge: 'cc', state: 'st' });
  });
  it.each([
    ['not JSON', '{nope'],
    ['a JSON scalar', '7'],
    ['JSON null', 'null'],
    ['an array', '[1]'],
    ['no expiresAt', JSON.stringify({ userId: 'u1' })],
    ['a string expiresAt', JSON.stringify({ ...record, expiresAt: 'soon' })],
    ['missing data', undefined],
  ])('treats %s as missing', async (_label, data) => {
    const store = await setup(data);
    expect(await store.get('access', 'tok', NOW)).toBeNull();
  });
  it('blanks non-string fields and drops non-string optionals', async () => {
    const store = await setup(JSON.stringify({ expiresAt: NOW + 1000, userId: 5, codeChallenge: 1 }));
    expect(await store.get('access', 'tok', NOW)).toEqual({
      userId: '',
      clientId: '',
      redirectUri: '',
      resource: '',
      scope: '',
      expiresAt: NOW + 1000,
    });
  });
});

describe('auth store record parsing boundaries', () => {
  it('treats a non-finite-looking expiresAt string as missing', async () => {
    const store = await setup(JSON.stringify({ ...record, expiresAt: '1800000001000' }));
    expect(await store.get('access', 'tok', NOW)).toBeNull();
  });
  it('treats an empty string as missing', async () => {
    const store = await setup('');
    expect(await store.get('access', 'tok', NOW)).toBeNull();
  });
});
