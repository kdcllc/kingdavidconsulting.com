// Static Web Apps client-principal check for the outreach API.
// SWA sets `x-ms-client-principal` (base64 JSON) on requests from a signed-in user.
import { safeParse } from 'valibot';
import { clientPrincipalSchema } from '../../shared/schemas.js';
import type { Req, Res } from '../http.js';
import { error } from './respond.js';

export const PRINCIPAL_HEADER = 'x-ms-client-principal';
export const ADMIN_ROLE = 'admin';

export interface ClientPrincipal {
  identityProvider: string;
  userId: string;
  userDetails: string;
  userRoles: string[];
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/**
 * Decode the `x-ms-client-principal` header (header name matched in any case).
 * Returns null when the header is missing, is not base64 JSON, or has no `userRoles` array.
 */
export function readPrincipal(headers: Record<string, string | undefined> | undefined): ClientPrincipal | null {
  if (!headers) return null;
  const key = Object.keys(headers).find((k) => k.toLowerCase() === PRINCIPAL_HEADER);
  const raw = key ? headers[key] : undefined;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const v: unknown = JSON.parse(Buffer.from(raw.trim(), 'base64').toString('utf8'));
    const parsed = safeParse(clientPrincipalSchema, v);
    if (!parsed.success) return null;
    const o = parsed.output;
    return {
      identityProvider: str(o.identityProvider),
      userId: str(o.userId),
      userDetails: str(o.userDetails),
      userRoles: o.userRoles.filter((r): r is string => typeof r === 'string'),
    };
  } catch {
    return null;
  }
}

/**
 * null when the request carries a principal with the `admin` role;
 * otherwise 401 (no/undecodable principal) or 403 (signed in without `admin`).
 */
export function requireAdmin(req: Req): Res | null {
  const principal = readPrincipal(req.headers);
  if (!principal) return error(401, 'Unauthorized');
  if (!principal.userRoles.some((r) => r.toLowerCase() === ADMIN_ROLE)) return error(403, 'Forbidden');
  return null;
}
