import { describe, expect, it } from 'vitest';
import { contrastRatio, orderStatuses, statusIcons, statusTones, WCAG_AA } from '../src';

describe('order status tones', () => {
  it('defines an icon for every status', () => {
    for (const status of orderStatuses) expect(statusIcons[status]).toBeTruthy();
  });

  for (const theme of ['light', 'dark'] as const) {
    it.each(orderStatuses)(`${theme}: %s pill text is readable`, (status) => {
      const tone = statusTones[theme][status];
      expect(contrastRatio(tone.onSoft, tone.soft)).toBeGreaterThanOrEqual(WCAG_AA.text);
    });
  }
});
