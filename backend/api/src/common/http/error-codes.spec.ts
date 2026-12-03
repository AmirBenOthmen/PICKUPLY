import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { API_ERROR_CODES } from '@pickuply/shared-types';
import { describe, expect, it } from 'vitest';
import { notFound, type NotFoundEntity } from './app-error.js';

/** Reads every non-test TypeScript file of the API (generated Prisma client excluded). */
function sources(dir = resolve(import.meta.dirname, '../..')): string {
  return readdirSync(dir)
    .map((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return name === 'generated' ? '' : sources(path);
      return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? readFileSync(path, 'utf8') : '';
    })
    .join('\n');
}

describe('API error codes', () => {
  const code = sources();
  const entities: NotFoundEntity[] = [
    'Restaurant',
    'Branch',
    'Category',
    'Product',
    'Order',
    'Employee',
    'User',
    'Plan',
    'Promotion',
  ];

  it('every <ENTITY>_NOT_FOUND code is part of the public list', () => {
    for (const e of entities) expect(API_ERROR_CODES).toContain(notFound(e).code);
  });

  it('every listed code is actually produced by the API (no dead codes)', () => {
    const produced = (c: string) =>
      code.includes(`'${c}'`) ||
      (c.endsWith('_NOT_FOUND') && entities.some((e) => `${e.toUpperCase()}_NOT_FOUND` === c));
    // Fallbacks produced from HTTP statuses / Prisma in the exception filter are quoted too.
    expect(API_ERROR_CODES.filter((c) => !produced(c))).toEqual([]);
  });

  it('error responses never echo English messages as the contract (codes are UPPER_SNAKE)', () => {
    for (const c of API_ERROR_CODES) expect(c).toMatch(/^[A-Z]+(_[A-Z]+)*$/);
  });
});
