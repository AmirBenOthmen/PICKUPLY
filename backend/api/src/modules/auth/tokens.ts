import { createHash, randomBytes } from 'node:crypto';

/** 256-bit random token, URL-safe. Used for refresh, reset and invitation tokens. */
export const randomToken = (bytes = 32): string => randomBytes(bytes).toString('base64url');

/** Tokens are stored as SHA-256 hashes: a database leak does not expose usable tokens. */
export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');
