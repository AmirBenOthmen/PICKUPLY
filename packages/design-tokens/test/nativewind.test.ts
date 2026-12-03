import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildTailwindPreset, darkTheme, lightTheme, nativeColorNames, themeVars } from '../src';

describe('nativewind theme', () => {
  it('produces RGB triplets for every semantic color in both themes', () => {
    for (const theme of [lightTheme, darkTheme]) {
      const vars = themeVars(theme);
      expect(Object.keys(vars)).toHaveLength(nativeColorNames.length);
      expect(vars['--color-primary']).toBe('255 107 53');
      for (const v of Object.values(vars)) expect(v).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/);
    }
  });

  it('keeps tailwind/preset.cjs in sync with the tokens', () => {
    const committed = readFileSync(resolve(import.meta.dirname, '../tailwind/preset.cjs'), 'utf8');
    expect(committed).toContain(JSON.stringify(buildTailwindPreset(), null, 2));
  });
});
