import { EmptyState, Skeleton } from '@pickuply/ui-native';
import { useLocalSearchParams } from 'expo-router';
import { QrCode } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { OrderLiveView } from '../../components/order-live';
import { Screen, ScreenHeader } from '../../components/screen';
import { useTracking } from '../../lib/queries';
import { useLiveOrder } from '../../lib/realtime';

/** Opened from a scanned QR link (https://<host>/t/<token> or pickuply://t/<token>); no account needed. */
export default function PublicTracking() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { t } = useTranslation();
  const tracking = useTracking(token);
  const live = useLiveOrder({ trackingToken: tracking.isSuccess ? token : null });

  return (
    <Screen>
      <ScreenHeader title={t('tracking.title')} />
      {tracking.isPending ? (
        <View className="gap-4 p-5">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-48 w-full" />
        </View>
      ) : tracking.isError ? (
        <EmptyState icon={QrCode} title={t('common.errorTitle')} message={t('tracking.invalid')} />
      ) : (
        <ScrollView contentContainerClassName="px-5 pb-16">
          <OrderLiveView
            justPlaced={false}
            live={live}
            data={{
              number: tracking.data.number,
              status: tracking.data.status,
              estimatedReadyAt: tracking.data.estimatedReadyAt,
              timeline: tracking.data.timeline,
              restaurantName: tracking.data.restaurant.name,
              branch: tracking.data.branch,
              qrValue: null,
            }}
          />
        </ScrollView>
      )}
    </Screen>
  );
}
