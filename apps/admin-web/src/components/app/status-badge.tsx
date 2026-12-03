import type { OrderStatus } from '@pickuply/shared-types';
import { useTranslation } from 'react-i18next';

/** Order status colors come from the design tokens (`--pk-status-*`). */
export function StatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useTranslation();
  const key = status.toLowerCase();
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{
        background: `var(--pk-status-${key}-soft)`,
        color: `var(--pk-status-${key}-on-soft)`,
      }}
    >
      <span
        className="size-1.5 rounded-full"
        style={{ background: `var(--pk-status-${key}-solid)` }}
      />
      {t(`status.${status}`)}
    </span>
  );
}
