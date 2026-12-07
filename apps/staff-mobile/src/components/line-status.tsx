import { statusTones } from '@pickuply/design-tokens';
import { NEXT_ITEM_STATUS, type OrderItemStatus } from '@pickuply/shared-types';
import { PressableScale, Text, useTheme } from '@pickuply/ui-native';
import { ChefHat, CircleCheck, Clock, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

const ICON: Record<OrderItemStatus, LucideIcon> = {
  PENDING: Clock,
  PREPARING: ChefHat,
  READY: CircleCheck,
};

/**
 * One-tap status of an order line for the cook (D-069): Waiting → Preparing → Ready, and a tap on
 * Ready goes back to Preparing (undo). Read-only when the order is not being prepared.
 */
export function LineStatus({
  status,
  busy = false,
  editable,
  onChange,
}: {
  status: OrderItemStatus;
  busy?: boolean;
  editable: boolean;
  onChange: (to: OrderItemStatus) => void;
}) {
  const { t } = useTranslation();
  const { scheme } = useTheme();
  const tone = statusTones[scheme][status];
  const Icon = ICON[status];
  const next = NEXT_ITEM_STATUS[status];
  return (
    <PressableScale
      onPress={() => {
        onChange(next);
      }}
      disabled={!editable || busy}
      accessibilityRole="button"
      accessibilityLabel={t('kitchen.lineStatus', { status: t(`kitchen.line.${status}`) })}
      accessibilityHint={editable ? t('kitchen.lineHint', { next: t(`kitchen.line.${next}`) }) : ''}
      accessibilityState={{ disabled: !editable, busy }}
      className="min-h-[44px] min-w-[132px] flex-row items-center justify-center gap-1.5 rounded-pill px-3"
      style={{ backgroundColor: tone.soft }}
    >
      {busy ? (
        <ActivityIndicator size="small" color={tone.onSoft} />
      ) : (
        <Icon size={16} color={tone.onSoft} strokeWidth={2} />
      )}
      <Text variant="label" style={{ color: tone.onSoft }} numberOfLines={1}>
        {t(`kitchen.line.${status}`)}
      </Text>
    </PressableScale>
  );
}
