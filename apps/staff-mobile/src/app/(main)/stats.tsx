import { Card, Skeleton, Text } from '@pickuply/ui-native';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';
import { ErrorState, Screen } from '../../components/screen';
import { useFormat } from '../../lib/format';
import { usePreferences } from '../../lib/preferences';
import { useStats } from '../../lib/queries';

function Kpi({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'danger' | 'primary';
}) {
  return (
    <Card className="min-w-[150px] flex-1 gap-1 p-4">
      <Text variant="caption" tone="secondary">
        {label}
      </Text>
      <Text variant="display" tone={tone}>
        {value}
      </Text>
    </Card>
  );
}

export default function Stats() {
  const { t } = useTranslation();
  const { money } = useFormat();
  const branchId = usePreferences((s) => s.branch?.id ?? '');
  const stats = useStats(branchId);

  return (
    <Screen>
      <ScrollView
        contentContainerClassName="gap-4 self-center px-5 pb-10 pt-3 w-full max-w-[920px]"
        refreshControl={
          <RefreshControl
            refreshing={stats.isRefetching}
            onRefresh={() => {
              void stats.refetch();
            }}
          />
        }
      >
        <Text variant="h1">{t('stats.title')}</Text>
        {stats.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : stats.isError ? (
          <ErrorState
            onRetry={() => {
              void stats.refetch();
            }}
          />
        ) : (
          <>
            <View className="flex-row flex-wrap gap-3">
              <Kpi label={t('stats.orders')} value={String(stats.data.totalOrders)} />
              <Kpi label={t('stats.active')} value={String(stats.data.active)} tone="primary" />
              <Kpi
                label={t('stats.completed')}
                value={String(stats.data.completed)}
                tone="success"
              />
              <Kpi
                label={t('stats.cancelled')}
                value={String(stats.data.cancelled)}
                tone="danger"
              />
              <Kpi
                label={t('stats.avgPrep')}
                value={
                  stats.data.avgPrepMinutes === null
                    ? t('stats.none')
                    : t('stats.minutes', { value: stats.data.avgPrepMinutes })
                }
              />
              <Kpi label={t('stats.revenue')} value={money(stats.data.revenue)} />
            </View>
            <Card className="gap-3 p-4">
              <Text variant="h3">{t('stats.perHour')}</Text>
              <View className="h-40 flex-row items-end gap-1">
                {Array.from({ length: 24 }, (_, h) => {
                  const count = stats.data.hourly.find((x) => x.hour === h)?.count ?? 0;
                  const max = Math.max(1, ...stats.data.hourly.map((x) => x.count));
                  return (
                    <View
                      key={h}
                      className="flex-1 items-center gap-1"
                      accessibilityLabel={`${h}h: ${count}`}
                    >
                      <View
                        className={`w-full rounded-t-xs ${count > 0 ? 'bg-primary' : 'bg-surface-muted'}`}
                        style={{ height: Math.max(4, (count / max) * 128) }}
                      />
                      {h % 3 === 0 ? (
                        <Text variant="caption" tone="muted">
                          {h}
                        </Text>
                      ) : (
                        <View className="h-4" />
                      )}
                    </View>
                  );
                })}
              </View>
            </Card>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
