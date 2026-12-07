import { Card, EmptyState, Skeleton, Text, useTheme } from '@pickuply/ui-native';
import { router } from 'expo-router';
import { MapPin, Store } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { ErrorState, Screen } from '../components/screen';
import { usePreferences } from '../lib/preferences';
import { useMyBranches } from '../lib/queries';

export default function Branches() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const branches = useMyBranches();
  const setBranch = usePreferences((s) => s.setBranch);
  return (
    <Screen edges={['top', 'bottom']}>
      <ScrollView contentContainerClassName="gap-4 self-center px-6 py-8 w-full max-w-[640px]">
        <Text variant="display">{t('branches.title')}</Text>
        {branches.isPending ? (
          [0, 1].map((i) => <Skeleton key={i} className="h-20 w-full" />)
        ) : branches.isError ? (
          <ErrorState
            onRetry={() => {
              void branches.refetch();
            }}
          />
        ) : branches.data.length === 0 ? (
          <EmptyState icon={Store} title={t('branches.title')} message={t('branches.empty')} />
        ) : (
          branches.data.map((b) => (
            <Card
              key={b.id}
              onPress={() => {
                setBranch({
                  id: b.id,
                  name: b.name,
                  restaurantId: b.restaurant.id,
                  restaurantName: b.restaurant.name,
                  role: b.role,
                });
                // A cashier starts on the till; everyone else on the kitchen board (D-070).
                router.replace(b.role === 'CASHIER' ? '/(main)/till' : '/(main)');
              }}
              className="flex-row items-center gap-4 p-5"
            >
              <View className="h-12 w-12 items-center justify-center rounded-pill bg-primary-soft">
                <MapPin size={22} color={colors.primaryText} />
              </View>
              <View className="flex-1">
                <Text variant="h3">{b.restaurant.name}</Text>
                <Text tone="secondary">
                  {b.name} · {b.city}
                </Text>
              </View>
              <Text variant="caption" tone="muted">
                {b.role}
              </Text>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
