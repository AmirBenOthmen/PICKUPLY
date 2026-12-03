import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

/** scrypt parameters (OWASP: N=2^17 r=8 p=1 recommended; 2^15 keeps login < 100 ms on small servers). */
const PARAMS = { N: 2 ** 15, r: 8, p: 1, keylen: 64 } as const;
const MAXMEM = 128 * PARAMS.N * PARAMS.r * 2;

/** Format: scrypt$N$r$p$saltBase64$hashBase64 — parameters are stored so they can evolve. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password.normalize('NFKC'), salt, PARAMS.keylen, {
    N: PARAMS.N,
    r: PARAMS.r,
    p: PARAMS.p,
    maxmem: MAXMEM,
  });
  return [
    'scrypt',
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString('base64'),
    hash.toString('base64'),
  ].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, n, r, p, saltB64, hashB64] = stored.split('$');
  if (algo !== 'scrypt' || !n || !r || !p || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const N = Number(n);
  const actual = await scrypt(
    password.normalize('NFKC'),
    Buffer.from(saltB64, 'base64'),
    expected.length,
    {
      N,
      r: Number(r),
      p: Number(p),
      maxmem: 128 * N * Number(r) * 2,
    },
  );
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** True when a stored hash uses weaker parameters than the current ones (rehash on login). */
export function needsRehash(stored: string): boolean {
  const [, n] = stored.split('$');
  return Number(n) < PARAMS.N;
}

/** A valid hash of a random password, used to equalize timing for unknown emails. */
export const DUMMY_HASH_PROMISE = hashPassword(randomBytes(16).toString('hex'));
