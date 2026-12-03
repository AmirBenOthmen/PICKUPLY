import { IconButton, Text } from '@pickuply/ui-native';
import { router } from 'expo-router';
import { ArrowLeft, ArrowRight, CloudOff } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@pickuply/ui-native';

export function Screen({
  children,
  edges = ['top'],
}: {
  children: ReactNode;
  edges?: ('top' | 'bottom')[];
}) {
  return (
    <SafeAreaView edges={edges} className="flex-1 bg-background">
      {children}
    </SafeAreaView>
  );
}

/** Header with a back button that mirrors in RTL. */
export function ScreenHeader({ title, right }: { title?: string; right?: ReactNode }) {
  const { t } = useTranslation();
  const BackIcon = I18nManager.isRTL ? ArrowRight : ArrowLeft;
  return (
    <View className="h-14 flex-row items-center justify-between px-4">
      <IconButton
        icon={BackIcon}
        label={t('common.back')}
        onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }}
      />
      {title ? (
        <Text variant="h3" numberOfLines={1} className="mx-3 flex-1 text-center">
          {title}
        </Text>
      ) : (
        <View className="flex-1" />
      )}
      <View className="min-w-[44px] items-end">{right}</View>
    </View>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon={CloudOff}
      title={t('common.errorTitle')}
      message={t('common.errorBody')}
      actionLabel={t('common.retry')}
      onAction={onRetry}
    />
  );
}
