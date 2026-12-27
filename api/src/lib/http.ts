// SDK-free HTTP adapters and helpers.
import { safeParse } from 'valibot';
import { contactFormBodySchema } from '../shared/schemas.js';

export const MAX_BODY_BYTES = 32 * 1024;

export interface Req {
  method?: string;
  headers: Record<string, string>;
  text?: string;
  tooLarge?: boolean;
}

export interface Res {
  status: number;
  headers?: Record<string, string>;
  jsonBody?: unknown;
}

/** Minimal shape of an @azure/functions v4 HttpRequest. */
export interface HttpRequestLike {
  method: string;
  headers: Iterable<[string, string]>;
  /** Body stream; when present it is read with a byte cap instead of text(). */
  body?: ReadableStream<Uint8Array> | null;
  text(): Promise<string>;
}

/**
 * Adapt an HttpRequest-shaped object to a plain req. Bodies over 32 KiB are flagged tooLarge
 * without buffering them: a declared Content-Length over the cap is rejected before reading,
 * and the streamed body is read only until the cap is exceeded.
 */
export async function toReq(request: HttpRequestLike): Promise<Req> {
  const headers: Record<string, string> = {};
  for (const [k, v] of request.headers) headers[String(k).toLowerCase()] = String(v);
  const tooLarge: Req = { tooLarge: true, headers };
  const declared = Number(headers['content-length']);
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return tooLarge;
  if (request.body) {
    const text = await readCapped(request.body, MAX_BODY_BYTES);
    if (text === null) return tooLarge;
    return { method: request.method, headers, text };
  }
  const text = await request.text();
  if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) return tooLarge;
  return { method: request.method, headers, text };
}

/** Read a byte stream as UTF-8, stopping (and cancelling the stream) once it exceeds `max` bytes; null when over. */
async function readCapped(stream: ReadableStream<Uint8Array>, max: number): Promise<string | null> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Map `{ status, headers?, jsonBody? }` to an HttpResponseInit-shaped object. */
export function toResponse(result: Res): Res {
  const out: Res = { status: result.status };
  if (result.headers) out.headers = result.headers;
  if (result.jsonBody !== undefined) out.jsonBody = result.jsonBody;
  return out;
}

/** Parse a JSON or form-encoded body to a plain object; malformed or other -> {}. */
export function parseBody({ contentType, text }: { contentType?: string | undefined; text?: string | undefined }): Record<string, unknown> {
  const ct = String(contentType || '').toLowerCase();
  try {
    if (ct.includes('application/json')) {
      const parsed = safeParse(contactFormBodySchema, JSON.parse(text ?? ''));
      return parsed.success ? parsed.output : {};
    }
    if (ct.includes('application/x-www-form-urlencoded')) {
      return Object.fromEntries(new URLSearchParams(text ?? ''));
    }
  } catch {
    return {};
  }
  return {};
}

export function wantsJson(accept: string | undefined): boolean {
  return String(accept || '')
    .toLowerCase()
    .includes('application/json');
}

/** Client IP: x-azure-clientip first, then the first x-forwarded-for entry (port stripped), then 'unknown'. */
export function clientIp(headers: Record<string, string> | undefined): string {
  const az = headers?.['x-azure-clientip'];
  if (typeof az === 'string' && az.trim()) return stripPort(az.trim());
  const xff = headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const first = (xff.split(',')[0] ?? '').trim();
    if (first) return stripPort(first);
  }
  return 'unknown';
}

function stripPort(v: string): string {
  const v4 = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(v);
  if (v4?.[1]) return v4[1];
  const v6 = /^\[([^\]]+)\](?::\d+)?$/.exec(v);
  if (v6?.[1]) return v6[1];
  return v;
}

export function json(status: number, body: unknown): Res {
  return { status, headers: { 'Content-Type': 'application/json' }, jsonBody: body };
}

export function redirect(path: string): Res {
  return { status: 303, headers: { Location: path } };
}
