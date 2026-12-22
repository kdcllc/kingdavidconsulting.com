// Best-effort table creation shared by the site API and the connector Function App.
// SDK-free: `table` only needs a `createTable()` method.

/** Creates the table when missing (a no-op if it exists). Never throws; failures are logged only. */
export async function ensureTable(
  table: { createTable(): Promise<unknown> },
  name: string,
  log: (...a: unknown[]) => void,
): Promise<void> {
  try {
    await table.createTable()
  } catch (err) {
    const e: { statusCode?: number; code?: string; name?: string } | null | undefined =
      typeof err === 'object' ? err : undefined
    log(`createTable ${name} failed`, e?.statusCode ?? e?.code ?? e?.name) // best effort
  }
}
