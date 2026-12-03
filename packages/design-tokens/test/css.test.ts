import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCss } from '../src/css';

describe('generated css', () => {
  const css = buildCss();

  it('exposes semantic colors and status tones', () => {
    expect(css).toContain('--pk-color-primary: #FF6B35;');
    expect(css).toContain('--pk-status-ready-soft:');
    expect(css).toContain(':root[data-theme="dark"]');
    expect(css).toContain('prefers-reduced-motion');
  });

  it('is committed up to date (run `pnpm --filter @pickuply/design-tokens build`)', () => {
    const committed = readFileSync(resolve(import.meta.dirname, '../css/tokens.css'), 'utf8');
    expect(committed).toBe(css);
  });
});
