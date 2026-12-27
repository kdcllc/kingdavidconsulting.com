// Typed fetch client for the waitlist admin routes, built only from the shared waitlist contract.
// Errors and sign-in handling match the outreach client in api.ts.
import { ApiError, NotAuthorizedError, ValidationError, createSignedOutHandler, recordSignedIn } from './api';
import type { FetchLike } from './api';
import { WAITLIST_ADMIN_ENDPOINTS } from './waitlistContract';
import type {
  WaitlistDeleteResponse,
  WaitlistEntry,
  WaitlistEntryResponse,
  WaitlistListResponse,
  WaitlistPromoteResponse,
  WaitlistUpdate,
} from './waitlistContract';

export interface WaitlistClientOptions {
  /** Defaults to the global fetch, looked up on each call. */
  fetch?: FetchLike;
  /** Called with LOGIN_URL when the session has ended. Defaults to window.location.assign. */
  navigate?: (url: string) => void;
}

export interface WaitlistClient {
  listEntries(): Promise<WaitlistEntry[]>;
  updateEntry(id: string, patch: WaitlistUpdate): Promise<WaitlistEntry>;
  /** Copies the entry into outreach leads; `created` is false when the lead already existed. */
  promoteEntry(id: string): Promise<WaitlistPromoteResponse>;
  /** Permanently deletes the entry; any outreach lead copied from it is kept. Throws the same errors as the other calls. */
  deleteWaitlistEntry(id: string): Promise<WaitlistDeleteResponse>;
}

const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

const readJson = async (res: Response): Promise<unknown> => {
  try {
    return await res.json();
  } catch {
    return undefined;
  }
};

export function createWaitlistClient(options: WaitlistClientOptions = {}): WaitlistClient {
  const doFetch: FetchLike = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const signedOut = createSignedOutHandler(options.navigate);

  async function sendJson<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const init: RequestInit = { method, credentials: 'same-origin', redirect: 'manual', headers };
    if (method === 'POST' || method === 'PATCH') {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body ?? {});
    }

    let res: Response;
    try {
      res = await doFetch(url, init);
    } catch (err) {
      // A cross-origin redirect to Microsoft sign-in surfaces as a network TypeError.
      if (err instanceof TypeError) return signedOut();
      throw err;
    }

    if (res.type === 'opaqueredirect' || res.status === 401) return signedOut();
    if (res.status === 403) throw new NotAuthorizedError();
    const data = await readJson(res);
    if (res.status === 400) {
      const errors = isRecord(data) && isRecord(data.errors) ? (data.errors as Record<string, string>) : {};
      throw new ValidationError(errors);
    }
    if (!res.ok) throw new ApiError(res.status);
    recordSignedIn();
    if (!isRecord(data)) throw new ApiError(res.status, 'Unexpected response from the server');
    return data as T;
  }

  return {
    async listEntries() {
      const data = await sendJson<WaitlistListResponse>('GET', WAITLIST_ADMIN_ENDPOINTS.entries);
      return Array.isArray(data.entries) ? data.entries : [];
    },
    async updateEntry(id, patch) {
      return (await sendJson<WaitlistEntryResponse>('PATCH', WAITLIST_ADMIN_ENDPOINTS.entry(id), patch)).entry;
    },
    async promoteEntry(id) {
      return sendJson<WaitlistPromoteResponse>('POST', WAITLIST_ADMIN_ENDPOINTS.promote(id));
    },
    async deleteWaitlistEntry(id) {
      return sendJson<WaitlistDeleteResponse>('DELETE', WAITLIST_ADMIN_ENDPOINTS.entry(id));
    },
  };
}
