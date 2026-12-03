import { useLocale } from '@/i18n';
import type { CSSProperties } from 'react';

/**
 * Direction-aware Recharts props. In Arabic the time axis runs right-to-left (most recent on the
 * left, like reading order), the value axis sits on the right, ticks use the locale's digits and
 * separators, and tooltips align to the start of the text.
 */
export function useChartProps() {
  const { rtl, locale, dir } = useLocale();
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const axis = {
    stroke: 'var(--muted-foreground)',
    fontSize: 12,
    tickLine: false,
    axisLine: false,
  } as const;
  const tooltipStyle: CSSProperties = {
    background: 'var(--popover)',
    border: '1px solid var(--border)',
    borderRadius: 12,
    direction: dir,
    textAlign: 'start',
  };
  return {
    rtl,
    xAxis: { ...axis, reversed: rtl },
    yAxis: {
      ...axis,
      orientation: rtl ? ('right' as const) : ('left' as const),
      tickFormatter: (v: number) => number.format(v),
    },
    tooltipStyle,
    margin: rtl ? { left: 8, right: 0 } : { left: 0, right: 8 },
  };
}
