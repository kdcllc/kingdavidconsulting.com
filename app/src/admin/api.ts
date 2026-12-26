// Typed fetch client for /api/outreach/*, built only from the shared outreach contract.
// Email goes out only through previewEmail then sendEmail (one lead, the previewed text).
import { OUTREACH_ENDPOINTS } from './outreachContract';
import type {
  Activity,
  ActivityCreatedResponse,
  ActivityInput,
  ActivityListResponse,
  EmailDraft,
  EmailPreview,
  EmailPreviewResponse,
  EmailSendRequest,
  EmailSentResponse,
  ImportRequest,
  ImportResponse,
  Lead,
  LeadInput,
  LeadListResponse,
  LeadResponse,
  ValidationErrors,
} from './outreachContract';

/** Static Web Apps Microsoft sign-in, returning to the admin page. */
export const LOGIN_URL = '/.auth/login/aad?post_login_redirect_uri=/admin';
/** Static Web Apps sign-out, returning to the home page. */
export const LOGOUT_URL = '/.auth/logout?post_logout_redirect_uri=/';
/** Static Web Apps endpoint describing the signed-in user. */
export const AUTH_ME_URL = '/.auth/me';

/** sessionStorage key holding when the admin page last sent the user to sign-in. */
const LOGIN_REDIRECT_KEY = 'kdc.admin.loginRedirectAt';
/** At most one automatic sign-in redirect per this window, so the page cannot loop with sign-in. */
const LOGIN_REDIRECT_WINDOW_MS = 2 * 60 * 1000;

/** A non-2xx response from the outreach API. */
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message = `Request failed (${status})`) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** The session has ended (401, a redirect to sign-in, or a network failure). */
export class SignedOutError extends ApiError {
  /** False when the page did not move to sign-in because it already tried moments ago. */
  readonly redirected: boolean;
  constructor(redirected = true) {
    super(401, 'Signed out');
    this.name = 'SignedOutError';
    this.redirected = redirected;
  }
}

/** Signed in, but without the `admin` role (403). */
export class NotAuthorizedError extends ApiError {
  constructor() {
    super(403, 'Not authorized');
    this.name = 'NotAuthorizedError';
  }
}

/** The API rejected the request body (400); `errors` maps field names to error codes. */
export class ValidationError extends ApiError {
  readonly errors: ValidationErrors;
  constructor(errors: ValidationErrors, message = 'Validation failed') {
    super(400, message);
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

/** The lead was emailed within the recent window and the send was not confirmed (409). */
export class RecentlyEmailedError extends ApiError {
  readonly lastEmailedOn: string;
  constructor(lastEmailedOn: string) {
    super(409, 'recently_emailed');
    this.name = 'RecentlyEmailedError';
    this.lastEmailedOn = lastEmailedOn;
  }
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface OutreachClientOptions {
  /** Defaults to the global fetch, looked up on each call. */
  fetch?: FetchLike;
  /** Called with LOGIN_URL when the session has ended. Defaults to window.location.assign. */
  navigate?: (url: string) => void;
}

export interface OutreachClient {
  listLeads(): Promise<Lead[]>;
  createLead(input: LeadInput): Promise<Lead>;
  updateLead(id: string, input: LeadInput): Promise<Lead>;
  deleteLead(id: string): Promise<void>;
  listActivities(leadId: string): Promise<Activity[]>;
  addActivity(leadId: string, input: ActivityInput): Promise<ActivityCreatedResponse>;
  importLeads(leads: unknown[]): Promise<ImportResponse>;
  /** Builds the exact message for one lead; sends nothing. */
  previewEmail(leadId: string, draft: EmailDraft): Promise<EmailPreview>;
  /** Sends one message to the lead and returns the logged activity and updated lead. */
  sendEmail(leadId: string, request: EmailSendRequest): Promise<EmailSentResponse>;
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

const readJson = async (res: Response): Promise<unknown> => {
  try {
    return await res.json();
  } catch {
    return undefined;
  }
};

const defaultNavigate = (url: string): void => {
  window.location.assign(url);
};

/** Records a sign-in redirect and returns true, unless one was made within the window or it cannot be recorded. */
const claimLoginRedirect = (): boolean => {
  try {
    const now = Date.now();
    const last = window.sessionStorage.getItem(LOGIN_REDIRECT_KEY);
    if (last !== null) {
      const age = now - Number(last);
      if (age >= 0 && age < LOGIN_REDIRECT_WINDOW_MS) return false;
    }
    window.sessionStorage.setItem(LOGIN_REDIRECT_KEY, String(now));
    return true;
  } catch {
    return false;
  }
};

/** The signed-out handling shared by the admin API clients. Always throws SignedOutError. */
export const createSignedOutHandler =
  (navigate: (url: string) => void = defaultNavigate) =>
  (): never => {
    const redirected = claimLoginRedirect();
    if (redirected) navigate(LOGIN_URL);
    throw new SignedOutError(redirected);
  };

export function createOutreachClient(options: OutreachClientOptions = {}): OutreachClient {
  const doFetch: FetchLike = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const signedOut = createSignedOutHandler(options.navigate);

  async function send(method: Method, url: string, body?: unknown): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const init: RequestInit = { method, credentials: 'same-origin', redirect: 'manual', headers };
    if (method === 'POST' || method === 'PUT') {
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
    if (res.status === 400) {
      const data = await readJson(res);
      const errors = isRecord(data) && isRecord(data.errors) ? (data.errors as ValidationErrors) : {};
      const message = isRecord(data) && typeof data.error === 'string' ? data.error : undefined;
      throw new ValidationError(errors, message);
    }
    if (!res.ok) {
      const data = await readJson(res);
      if (res.status === 409 && isRecord(data) && data.error === 'recently_emailed') {
        throw new RecentlyEmailedError(typeof data.lastEmailedOn === 'string' ? data.lastEmailedOn : '');
      }
      throw new ApiError(res.status, isRecord(data) && typeof data.error === 'string' ? data.error : undefined);
    }
    return res;
  }

  async function sendJson<T>(method: Method, url: string, body?: unknown): Promise<T> {
    const res = await send(method, url, body);
    const data = await readJson(res);
    if (!isRecord(data)) throw new ApiError(res.status, 'Unexpected response from the server');
    return data as T;
  }

  return {
    async listLeads() {
      const data = await sendJson<LeadListResponse>('GET', OUTREACH_ENDPOINTS.leads);
      return Array.isArray(data.leads) ? data.leads : [];
    },
    async createLead(input) {
      return (await sendJson<LeadResponse>('POST', OUTREACH_ENDPOINTS.leads, input)).lead;
    },
    async updateLead(id, input) {
      return (await sendJson<LeadResponse>('PUT', OUTREACH_ENDPOINTS.lead(id), input)).lead;
    },
    async deleteLead(id) {
      await send('DELETE', OUTREACH_ENDPOINTS.lead(id));
    },
    async listActivities(leadId) {
      const data = await sendJson<ActivityListResponse>('GET', OUTREACH_ENDPOINTS.activities(leadId));
      return Array.isArray(data.activities) ? data.activities : [];
    },
    async addActivity(leadId, input) {
      return sendJson<ActivityCreatedResponse>('POST', OUTREACH_ENDPOINTS.activities(leadId), input);
    },
    async importLeads(leads) {
      const body: ImportRequest = { leads };
      return sendJson<ImportResponse>('POST', OUTREACH_ENDPOINTS.import, body);
    },
    async previewEmail(leadId, draft) {
      const body: EmailDraft = { subject: draft.subject, body: draft.body, proposalUrl: draft.proposalUrl };
      const data = await sendJson<EmailPreviewResponse>('POST', OUTREACH_ENDPOINTS.emailPreview(leadId), body);
      if (!isRecord(data.preview)) throw new ApiError(200, 'Unexpected response from the server');
      return data.preview;
    },
    async sendEmail(leadId, request) {
      const body: EmailSendRequest = { subject: request.subject, body: request.body, proposalUrl: request.proposalUrl };
      if (request.confirmRecent === true) body.confirmRecent = true;
      return sendJson<EmailSentResponse>('POST', OUTREACH_ENDPOINTS.email(leadId), body);
    },
  };
}

export interface CurrentUser {
  userDetails: string;
  userRoles: string[];
}

/** The signed-in Static Web Apps user, or null when unknown. Never throws. */
export async function fetchCurrentUser(doFetch: FetchLike = (input, init) => globalThis.fetch(input, init)): Promise<CurrentUser | null> {
  try {
    const res = await doFetch(AUTH_ME_URL, { credentials: 'same-origin', redirect: 'manual', headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await readJson(res);
    const principal = isRecord(data) ? data.clientPrincipal : undefined;
    if (!isRecord(principal) || typeof principal.userDetails !== 'string') return null;
    const roles = Array.isArray(principal.userRoles) ? principal.userRoles.filter((r): r is string => typeof r === 'string') : [];
    return { userDetails: principal.userDetails, userRoles: roles };
  } catch {
    return null;
  }
}
