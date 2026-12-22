// Response helpers for the outreach API: every response carries Cache-Control: no-store.
import type { ErrorResponse } from '../../shared/outreach.js';
import { json, type Res } from '../http.js';

/** JSON response with Cache-Control: no-store. */
export function reply(status: number, body: unknown): Res {
  const r = json(status, body);
  return { ...r, headers: { ...r.headers, 'Cache-Control': 'no-store' } };
}

/** JSON error response (`ErrorResponse`) with Cache-Control: no-store. */
export function error(status: number, message: string): Res {
  const body: ErrorResponse = { error: message };
  return reply(status, body);
}

/** 204 with no body and Cache-Control: no-store. */
export function noContent(): Res {
  return { status: 204, headers: { 'Cache-Control': 'no-store' } };
}
