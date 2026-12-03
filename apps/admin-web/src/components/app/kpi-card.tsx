import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * KPI with delta vs previous period. `higherIsBetter=false` flips the color (e.g. prep time,
 * cancellations). Delta is also given in text, so color is never the only signal.
 */
export function KpiCard({
  label,
  value,
  current,
  previous,
  higherIsBetter = true,
}: {
  label: string;
  value: string;
  current?: number | null;
  previous?: number | null;
  higherIsBetter?: boolean;
}) {
  const { t } = useTranslation();
  const hasDelta = typeof current === 'number' && typeof previous === 'number' && previous > 0;
  const delta = hasDelta ? ((current - previous) / previous) * 100 : 0;
  const good = delta === 0 ? null : delta > 0 === higherIsBetter;
  const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus;
  return (
    <Card className="gap-0 py-0">
      <CardContent className="p-5">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <p className="mt-2 font-display text-3xl font-extrabold tabular-nums">{value}</p>
        {hasDelta ? (
          <p
            className={cn(
              'mt-2 flex items-center gap-1 text-xs font-semibold',
              good === null ? 'text-muted-foreground' : good ? 'text-success' : 'text-destructive',
            )}
          >
            <Icon className="size-3.5 rtl:-scale-x-100" aria-hidden />
            {`${delta > 0 ? '+' : ''}${delta.toFixed(1)} %`}{' '}
            <span className="font-normal text-muted-foreground">{t('overview.vsPrevious')}</span>
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">&nbsp;</p>
        )}
      </CardContent>
    </Card>
  );
}
