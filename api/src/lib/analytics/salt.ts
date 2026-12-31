// The daily visitor-hash salt. SDK-free: `table` is a TableClient subset.
import { dayKey } from '../../shared/analytics.js';

const PK = 'salt';
const DAY_MS = 86_400_000;

export interface SaltTableLike {
  getEntity(partitionKey: string, rowKey: string): Promise<object>;
  createEntity(entity: { partitionKey: string; rowKey: string; salt: string }): Promise<unknown>;
  deleteEntity(partitionKey: string, rowKey: string): Promise<unknown>;
  listEntities(options: { queryOptions: { filter: string } }): AsyncIterable<{ rowKey?: string | undefined }>;
}

const status = (err: unknown): number | undefined => (err as { statusCode?: number } | null)?.statusCode;

/**
 * Returns the salt of a `yyyyMMdd` day, creating it on first use. Salts of days before yesterday are
 * deleted on the first use of each day, so a visitor hash cannot be recomputed after two days.
 */
export function createSaltProvider(
  table: SaltTableLike,
  now: () => number,
  random: () => string,
  log: (...a: unknown[]) => void = () => {},
): (day: string) => Promise<string> {
  const cache = new Map<string, Promise<string>>();
  let cleanedOn = '';

  const read = async (day: string): Promise<string> => ((await table.getEntity(PK, day)) as { salt: string }).salt;

  async function load(day: string): Promise<string> {
    try {
      return await read(day);
    } catch (err) {
      if (status(err) !== 404) throw err;
    }
    const salt = random();
    try {
      await table.createEntity({ partitionKey: PK, rowKey: day, salt });
      return salt;
    } catch (err) {
      if (status(err) !== 409) throw err;
      return read(day); // another instance created it first
    }
  }

  async function cleanup(oldestKept: string): Promise<void> {
    for (const day of cache.keys()) if (day < oldestKept) cache.delete(day);
    try {
      const filter = `PartitionKey eq '${PK}' and RowKey lt '${oldestKept}'`;
      for await (const { rowKey } of table.listEntities({ queryOptions: { filter } })) {
        if (rowKey && rowKey < oldestKept) await table.deleteEntity(PK, rowKey);
      }
    } catch (err) {
      log('salt cleanup failed', status(err));
    }
  }

  return async (day) => {
    const time = now();
    const today = dayKey(time);
    if (today !== cleanedOn) {
      cleanedOn = today;
      await cleanup(dayKey(time - DAY_MS));
    }
    let salt = cache.get(day);
    if (!salt) {
      salt = load(day).catch((err: unknown) => {
        cache.delete(day);
        throw err;
      });
      cache.set(day, salt);
    }
    return salt;
  };
}
