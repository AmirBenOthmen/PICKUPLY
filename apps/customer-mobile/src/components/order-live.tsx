import type { OrderStatus } from '@pickuply/shared-types';
import { Card, StatusPill, Text, useTheme } from '@pickuply/ui-native';
import * as Haptics from 'expo-haptics';
import { CircleCheckBig, Radio, WifiOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Linking, Platform, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import Animated, { FadeInDown, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { minutesUntil, useFormat } from '../lib/format';
import type { LiveState } from '../lib/realtime';
import { OrderTracker } from './order-tracker';
import { Button } from '@pickuply/ui-native';
import { MapPin, Phone } from 'lucide-react-native';

export interface LiveOrderData {
  number: string;
  status: OrderStatus;
  estimatedReadyAt: string | null;
  timeline: { status: OrderStatus; at: string }[];
  restaurantName: string;
  branch: {
    name: string;
    street: string;
    city: string;
    phone: string | null;
    latitude: number;
    longitude: number;
  };
  qrValue: string | null;
}

function useTick(ms: number) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      set((n) => n + 1);
    }, ms);
    return () => {
      clearInterval(id);
    };
  }, [ms]);
}

/** Shared by the customer order screen and the public tracking deep link. */
export function OrderLiveView({
  data,
  live,
  justPlaced,
}: {
  data: LiveOrderData;
  live: LiveState;
  justPlaced: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { time } = useFormat();
  const reduced = useReducedMotion();
  useTick(30_000);
  const previous = useRef(data.status);

  // Status change feedback: haptic + screen reader announcement.
  useEffect(() => {
    if (previous.current !== data.status) {
      previous.current = data.status;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
      AccessibilityInfo.announceForAccessibility(t(`order.headline.${data.status}`));
    }
  }, [data.status, t]);

  const left = minutesUntil(data.estimatedReadyAt);
  const active = !['COMPLETED', 'CANCELLED'].includes(data.status);
  const openMaps = () => {
    const { latitude: lat, longitude: lng } = data.branch;
    const url =
      Platform.OS === 'ios'
        ? `maps:0,0?q=${lat},${lng}`
        : `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(data.restaurantName)})`;
    void Linking.openURL(url);
  };

  return (
    <View className="gap-5">
      {justPlaced ? (
        <Animated.View
          entering={reduced ? undefined : ZoomIn.springify().damping(12)}
          className="items-center gap-2 pt-2"
        >
          <View className="h-16 w-16 items-center justify-center rounded-pill bg-accent">
            <CircleCheckBig size={34} color={colors.onAccent} />
          </View>
          <Text variant="label" tone="success">
            {t('order.successTitle')}
          </Text>
        </Animated.View>
      ) : null}

      <Animated.View entering={FadeInDown} className="gap-3">
        <View className="flex-row items-center justify-between">
          <StatusPill status={data.status} label={t(`order.status.${data.status}`)} size="lg" />
          {active ? (
            <View className="flex-row items-center gap-1.5" accessibilityLiveRegion="polite">
              {live === 'live' ? (
                <Radio size={14} color={colors.success} />
              ) : (
                <WifiOff size={14} color={colors.warning} />
              )}
              <Text variant="caption" tone={live === 'live' ? 'success' : 'warning'}>
                {live === 'live' ? t('order.live') : t('order.reconnecting')}
              </Text>
            </View>
          ) : null}
        </View>
        <Text variant="display" accessibilityRole="header">
          {t(`order.headline.${data.status}`)}
        </Text>
        {active && data.estimatedReadyAt && data.status !== 'READY' ? (
          <Text variant="bodyLg" tone="secondary">
            {t('order.readyBy', { time: time(data.estimatedReadyAt) })}
            {left !== null && left > 0 ? ` · ${t('order.readyIn', { count: left })}` : ''}
          </Text>
        ) : null}
      </Animated.View>

      {data.status !== 'CANCELLED' ? (
        <Card className="p-5">
          <OrderTracker status={data.status} timeline={data.timeline} />
        </Card>
      ) : null}

      {data.qrValue && active ? (
        <Card className="items-center gap-3 p-6">
          <Text variant="label" tone="secondary">
            {t('order.showCode')}
          </Text>
          <View
            className="rounded-md bg-white p-4"
            accessibilityLabel={t('order.showCode')}
            accessible
          >
            <QRCode value={data.qrValue} size={196} color="#111827" backgroundColor="#FFFFFF" />
          </View>
          <Text variant="caption" tone="muted">
            {t('order.orSay')}
          </Text>
          <Text variant="displayXl" style={{ fontVariant: ['tabular-nums'] }}>
            #{data.number}
          </Text>
        </Card>
      ) : null}

      <Card className="gap-3 p-4">
        <Text variant="overline" tone="muted">
          {t('order.pickup')}
        </Text>
        <Text variant="h3">
          {data.restaurantName} — {data.branch.name}
        </Text>
        <Text tone="secondary">
          {data.branch.street}, {data.branch.city}
        </Text>
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button
              label={t('order.directions')}
              icon={MapPin}
              variant="secondary"
              size="md"
              onPress={openMaps}
            />
          </View>
          {data.branch.phone ? (
            <View className="flex-1">
              <Button
                label={t('order.call')}
                icon={Phone}
                variant="secondary"
                size="md"
                onPress={() => {
                  void Linking.openURL(`tel:${data.branch.phone ?? ''}`);
                }}
              />
            </View>
          ) : null}
        </View>
      </Card>
    </View>
  );
}
