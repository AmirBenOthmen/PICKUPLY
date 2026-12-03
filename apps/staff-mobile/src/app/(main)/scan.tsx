import type { OrderView } from '@pickuply/shared-types';
import { Button, Text, useTheme } from '@pickuply/ui-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { CircleCheckBig, CircleX, ScanLine } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Screen } from '../../components/screen';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { usePreferences } from '../../lib/preferences';
import { useBoard, usePickup, useTransition } from '../../lib/queries';

type Result = { ok: true; order: OrderView } | { ok: false; message: string; detail?: string };

export default function Scan() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // The camera only runs while this tab is visible (battery, privacy).
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
      };
    }, []),
  );
  const [permission, requestPermission] = useCameraPermissions();
  const branchId = usePreferences((s) => s.branch?.id ?? '');
  const pickup = usePickup(branchId);
  const board = useBoard(branchId);
  const transition = useTransition(branchId);
  const [result, setResult] = useState<Result | null>(null);
  const [manual, setManual] = useState('');
  // One scan at a time: the camera keeps firing while the code is in view.
  const locked = useRef(false);

  const finish = (r: Result) => {
    setResult(r);
    void Haptics.notificationAsync(
      r.ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
    ).catch(() => undefined);
  };
  const failure = (e: unknown): Result => {
    const details =
      e instanceof ApiError ? (e.details as { number?: string } | undefined) : undefined;
    return {
      ok: false,
      message: errorMessage(t, e),
      ...(details?.number ? { detail: `#${details.number}` } : {}),
    };
  };

  const onScan = (data: string) => {
    if (locked.current || result) return;
    locked.current = true;
    pickup.mutate(data, {
      onSuccess: (order) => {
        finish({ ok: true, order });
      },
      onError: (e) => {
        finish(failure(e));
      },
    });
  };

  const handOverByNumber = () => {
    const number = manual.trim().replace(/^#/, '').padStart(3, '0');
    const order = board.data?.items.find((o) => o.number === number && o.status === 'READY');
    if (!order) {
      finish({ ok: false, message: t('scan.notFound') });
      return;
    }
    transition.mutate(
      { order, to: 'COMPLETED' },
      {
        onSuccess: (o) => {
          finish({ ok: true, order: o });
        },
        onError: (e) => {
          finish(failure(e));
        },
      },
    );
  };

  const reset = () => {
    setResult(null);
    setManual('');
    locked.current = false;
  };

  if (result) {
    return (
      <Screen>
        <View
          className={`flex-1 items-center justify-center gap-5 px-8 ${result.ok ? 'bg-success-soft' : 'bg-danger-soft'}`}
        >
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            {result.ok ? (
              <CircleCheckBig size={120} color={colors.success} />
            ) : (
              <CircleX size={120} color={colors.danger} />
            )}
          </Animated.View>
          <Text variant="display" tone={result.ok ? 'success' : 'danger'} className="text-center">
            {result.ok ? t('scan.success', { number: result.order.number }) : result.message}
          </Text>
          {result.ok && result.order.customer ? (
            <Text variant="h2" className="text-center">
              {t('scan.successBody', {
                name: `${result.order.customer.firstName} ${result.order.customer.lastInitial}.`,
              })}
            </Text>
          ) : null}
          {!result.ok && result.detail ? <Text variant="h2">{result.detail}</Text> : null}
          <View className="w-full max-w-[420px]">
            <Button label={t('scan.next')} size="xl" onPress={reset} />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View className="flex-1 gap-4 self-center px-5 pt-3 w-full max-w-[720px]">
        <Text variant="h1">{t('scan.title')}</Text>
        {!permission ? null : !permission.granted ? (
          <View className="flex-1 items-center justify-center gap-4">
            <ScanLine size={64} color={colors.textMuted} />
            <Text tone="secondary" className="text-center">
              {t('scan.permission')}
            </Text>
            <Button
              label={t('scan.allow')}
              fullWidth={false}
              onPress={() => {
                void requestPermission();
              }}
            />
          </View>
        ) : (
          <View className="flex-1 overflow-hidden rounded-xl bg-black">
            {focused ? (
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={({ data }) => {
                  onScan(data);
                }}
              />
            ) : null}
            <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
              <View className="h-64 w-64 rounded-xl border-4 border-primary" />
              <Text variant="label" className="mt-4 text-white">
                {pickup.isPending ? '…' : t('scan.hint')}
              </Text>
            </View>
          </View>
        )}
        <View className="flex-row items-center gap-2 pb-4">
          <TextInput
            value={manual}
            onChangeText={setManual}
            keyboardType="number-pad"
            placeholder={t('scan.manualPlaceholder')}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t('scan.manual')}
            className="h-14 flex-1 rounded-sm border border-border bg-surface px-4 text-text"
            style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20 }}
          />
          <Button
            label={t('scan.manualSubmit')}
            fullWidth={false}
            size="xl"
            disabled={manual.trim().length === 0}
            loading={transition.isPending}
            onPress={handOverByNumber}
          />
        </View>
      </View>
    </Screen>
  );
}
