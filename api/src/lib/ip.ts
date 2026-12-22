import { createHmac } from 'node:crypto';

/** Salted SHA-256 HMAC (hex) of a client IP. The raw IP is never stored or logged. */
export function hashIp(ip: string, salt: string): string {
  return createHmac('sha256', salt).update(ip).digest('hex');
}
