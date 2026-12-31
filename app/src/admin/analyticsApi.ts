// Typed fetch client for the analytics report, built only from the shared analytics contract.
// Errors and sign-in handling match the outreach client in api.ts.
import { ApiError, NotAuthorizedError, ValidationError, createSignedOutHandler, recordSignedIn } from './api';
import type { FetchLike } from './api';
import { REPORT_PATH } from './analyticsContract';
import type { AnalyticsReport, ReportQuery } from './analyticsContract';

export interface AnalyticsClient {
  /** Absent fields are left out of the query, so the server applies its defaults. */
  report(q: Partial<ReportQuery>): Promise<AnalyticsReport>;
}

const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

const readJson = async (res: Response): Promise<unknown> => {
  try {
    return await res.json();
  } catch {
    return undefined;
  }
};

export function createAnalyticsClient({ fetch }: { fetch?: FetchLike } = {}): AnalyticsClient {
  const doFetch: FetchLike = fetch ?? ((input, init) => globalThis.fetch(input, init));
  const signedOut = createSignedOutHandler();

  return {
    async report(q) {
      const params = new URLSearchParams();
      for (const key of ['site', 'from', 'to'] as const) {
        const value = q[key];
        if (value) params.set(key, value);
      }
      const query = params.toString();

      let res: Response;
      try {
        res = await doFetch(query ? `${REPORT_PATH}?${query}` : REPORT_PATH, {
          method: 'GET',
          credentials: 'same-origin',
          redirect: 'manual',
          headers: { Accept: 'application/json' },
        });
      } catch (err) {
        // A cross-origin redirect to Microsoft sign-in surfaces as a network TypeError.
        if (err instanceof TypeError) return signedOut();
        throw err;
      }

      if (res.type === 'opaqueredirect' || res.status === 401) return signedOut();
      if (res.status === 403) throw new NotAuthorizedError();
      const data = await readJson(res);
      if (res.status === 400) {
        const message = isRecord(data) && typeof data.error === 'string' ? data.error : undefined;
        throw new ValidationError({}, message);
      }
      if (!res.ok) throw new ApiError(res.status);
      recordSignedIn();
      if (!isRecord(data)) throw new ApiError(res.status, 'Unexpected response from the server');
      return data as unknown as AnalyticsReport;
    },
  };
}
