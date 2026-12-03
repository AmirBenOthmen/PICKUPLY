import { describe, expect, it } from 'vitest';
import { breakpoints, spacing, textStyles, touchTarget } from '../src';

describe('scale tokens', () => {
  it('keeps spacing on the 2px/4px grid', () => {
    for (const value of Object.values(spacing)) expect(value % 2).toBe(0);
  });

  it('keeps line heights on a 2px grid and above font size', () => {
    for (const [name, style] of Object.entries(textStyles)) {
      expect(style.lineHeight % 2, name).toBe(0);
      expect(style.lineHeight, name).toBeGreaterThanOrEqual(style.fontSize);
    }
  });

  it('meets platform minimum touch targets', () => {
    expect(touchTarget.customer).toBeGreaterThanOrEqual(44);
    expect(touchTarget.staff).toBeGreaterThanOrEqual(48);
  });

  it('orders breakpoints ascending', () => {
    const values = Object.values(breakpoints);
    expect([...values].sort((a, b) => a - b)).toEqual(values);
  });
});
