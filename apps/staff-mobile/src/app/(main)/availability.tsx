import { Card, Skeleton, Text, useTheme } from '@pickuply/ui-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, Switch, View } from 'react-native';
import { ErrorState, Screen } from '../../components/screen';
import { useFormat } from '../../lib/format';
import { usePreferences } from '../../lib/preferences';
import { useBranchAvailability, useStaffMenu } from '../../lib/queries';

export default function Availability() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { money } = useFormat();
  const branch = usePreferences((s) => s.branch);
  const menu = useStaffMenu(branch?.restaurantId ?? '');
  const toggle = useBranchAvailability(branch?.id ?? '', branch?.restaurantId ?? '');

  return (
    <Screen>
      <ScrollView contentContainerClassName="gap-4 self-center px-5 pb-10 pt-3 w-full max-w-[820px]">
        <Text variant="h1">{t('availability.title')}</Text>
        <Text tone="secondary">{t('availability.hint')}</Text>
        {menu.isPending ? (
          [0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" />)
        ) : menu.isError ? (
          <ErrorState
            onRetry={() => {
              void menu.refetch();
            }}
          />
        ) : (
          menu.data.map((c) => (
            <View key={c.id} className="gap-2">
              <Text variant="overline" tone="muted" className="mt-2">
                {c.name}
              </Text>
              <Card>
                {c.products.map((p, i) => {
                  const override = p.branchOverrides.find((o) => o.branchId === branch?.id);
                  const on = p.isAvailable && (override?.isAvailable ?? true);
                  return (
                    <View
                      key={p.id}
                      className={`min-h-[64px] flex-row items-center gap-3 px-4 py-2 ${i > 0 ? 'border-t border-border' : ''}`}
                    >
                      <View className="flex-1">
                        <Text variant="bodyStrong" tone={on ? 'default' : 'muted'}>
                          {p.name}
                        </Text>
                        <Text variant="caption" tone={on ? 'success' : 'danger'}>
                          {on ? t('availability.available') : t('availability.soldOut')} ·{' '}
                          {money(override?.priceOverride ?? p.price)}
                        </Text>
                      </View>
                      <Switch
                        value={on}
                        disabled={!p.isAvailable || toggle.isPending}
                        accessibilityLabel={p.name}
                        trackColor={{ true: colors.success, false: colors.borderStrong }}
                        onValueChange={(v) => {
                          toggle.mutate({ productId: p.id, isAvailable: v });
                        }}
                        style={{ transform: [{ scale: 1.2 }] }}
                      />
                    </View>
                  );
                })}
              </Card>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
