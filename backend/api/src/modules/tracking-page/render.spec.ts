import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { esc, pickLang } from './render.js';

describe('tracking page helpers', () => {
  it('escapes HTML in text and attributes', () => {
    expect(esc(`<img src=x onerror="alert('x')">&`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;',
    );
  });

  it('negotiates fr / en / ar with French as default', () => {
    expect(pickLang('ar-TN,ar;q=0.9,fr;q=0.8')).toBe('ar');
    expect(pickLang('en-GB,en;q=0.9')).toBe('en');
    expect(pickLang('de-DE')).toBe('fr');
    expect(pickLang(undefined)).toBe('fr');
  });
});

describe('tracking page status colors', () => {
  it('mirror the design-token status tones', () => {
    const css = readFileSync(resolve(import.meta.dirname, 'render.ts'), 'utf8');
    const status = readFileSync(
      resolve(import.meta.dirname, '../../../../../packages/design-tokens/src/status.ts'),
      'utf8',
    );
    const palette = readFileSync(
      resolve(import.meta.dirname, '../../../../../packages/design-tokens/src/palette.ts'),
      'utf8',
    );
    // Resolve `p.<scale>[<step>]` references from status.ts to hex values in palette.ts.
    const hex = (scale: string, step: string) => {
      const block = new RegExp(`${scale}: {([^}]*)}`).exec(palette)?.[1] ?? '';
      return new RegExp(`${step}: '(#[0-9A-F]{6})'`).exec(block)?.[1];
    };
    const light = /light: \{([\s\S]*?)\n {2}\},/.exec(status)?.[1] ?? '';
    const tones = [
      ...light.matchAll(
        /(\w+): \{ solid: [^,]+, soft: p\.(\w+)\[(\d+)\], onSoft: p\.(\w+)\[(\d+)\] \}/g,
      ),
    ];
    expect(tones).toHaveLength(6);
    for (const m of tones) {
      const [, name = '', softScale = '', softStep = '', onScale = '', onStep = ''] = m;
      expect(css).toContain(
        `.s-${name}{background:${hex(softScale, softStep) ?? 'missing'};color:${hex(onScale, onStep) ?? 'missing'}}`,
      );
    }
  });
});
