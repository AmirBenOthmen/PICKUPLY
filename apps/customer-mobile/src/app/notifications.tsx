import { Card, EmptyState, Skeleton, Text } from '@pickuply/ui-native';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { BellOff } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';
import { ErrorState, Screen, ScreenHeader } from '../components/screen';
import { api } from '../lib/api';
import { useFormat } from '../lib/format';
import { keys, useNotifications } from '../lib/queries';

export default function Notifications() {
  const { t } = useTranslation();
  const { date } = useFormat();
  const qc = useQueryClient();
  const list = useNotifications();
  const unread = list.data?.unread ?? 0;

  useEffect(() => {
    if (unread > 0) {
      void api('/me/notifications/read', { method: 'POST' }).then(() =>
        qc.invalidateQueries({ queryKey: keys.notifications }),
      );
    }
  }, [unread, qc]);

  return (
    <Screen>
      <ScreenHeader title={t('notifications.title')} />
      {list.isPending ? (
        <View className="gap-3 p-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </View>
      ) : list.isError ? (
        <ErrorState
          onRetry={() => {
            void list.refetch();
          }}
        />
      ) : (
        <FlatList
          data={list.data.items}
          keyExtractor={(n) => n.id}
          contentContainerClassName="gap-3 px-5 pb-16"
          ListEmptyComponent={
            <EmptyState
              icon={BellOff}
              title={t('notifications.emptyTitle')}
              message={t('notifications.emptyBody')}
            />
          }
          renderItem={({ item }) => {
            const orderId = typeof item.data?.orderId === 'string' ? item.data.orderId : null;
            return (
              <Card
                onPress={
                  orderId
                    ? () => {
                        router.push({ pathname: '/order/[id]', params: { id: orderId } });
                      }
                    : undefined
                }
                className={`gap-1 p-4 ${item.readAt ? '' : 'border-s-4 border-primary'}`}
              >
                <Text variant="label">{item.title}</Text>
                <Text tone="secondary">{item.body}</Text>
                <Text variant="caption" tone="muted">
                  {date(item.createdAt)}
                </Text>
              </Card>
            );
          }}
        />
      )}
    </Screen>
  );
}
