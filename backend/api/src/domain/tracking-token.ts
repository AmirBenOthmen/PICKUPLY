import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * QR / tracking tokens: `<trackingId>.<signature>`.
 * - trackingId: 96 random bits stored on the order (not secret by itself).
 * - signature: HMAC-SHA256(trackingId, TRACKING_TOKEN_SECRET), truncated to 128 bits.
 * A token cannot be forged or guessed, contains no personal data, and a database leak alone
 * does not reveal valid tokens. Revocation: `Order.trackingRevokedAt`.
 */
export const createTrackingId = (): string => randomBytes(12).toString('base64url');

const sign = (id: string, secret: string) =>
  createHmac('sha256', secret).update(id).digest().subarray(0, 16).toString('base64url');

export const signTrackingToken = (trackingId: string, secret: string): string =>
  `${trackingId}.${sign(trackingId, secret)}`;

/** Accepts a raw token or a full tracking URL; returns the trackingId when the signature is valid. */
export function verifyTrackingToken(input: string, secret: string): string | null {
  const path = input.trim().split(/[?#]/)[0] ?? '';
  const token = path.split('/').filter(Boolean).at(-1) ?? '';
  const [id, signature, extra] = token.split('.');
  if (!id || !signature || extra !== undefined || !/^[\w-]{16}$/.test(id)) return null;
  const expected = Buffer.from(sign(id, secret));
  const actual = Buffer.from(signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? id : null;
}
