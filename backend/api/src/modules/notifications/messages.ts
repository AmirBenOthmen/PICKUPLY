import type { OrderStatus } from '@pickuply/shared-types';

type Locale = 'fr' | 'en' | 'ar';
interface Message {
  title: string;
  body: string;
}

/** Customer notification texts per order status, in the customer's language. */
const MESSAGES: Record<Locale, Partial<Record<OrderStatus, (n: string, r: string) => Message>>> = {
  fr: {
    CONFIRMED: (n, r) => ({
      title: 'Commande acceptée',
      body: `${r} a accepté votre commande #${n}.`,
    }),
    PREPARING: (n) => ({
      title: 'En préparation 🔥',
      body: `Votre commande #${n} est en cuisine.`,
    }),
    READY: (n, r) => ({
      title: 'Votre commande est prête !',
      body: `La commande #${n} vous attend chez ${r}.`,
    }),
    COMPLETED: (n) => ({ title: 'Bon appétit !', body: `Commande #${n} récupérée. Merci !` }),
    CANCELLED: (n) => ({ title: 'Commande annulée', body: `La commande #${n} a été annulée.` }),
  },
  en: {
    CONFIRMED: (n, r) => ({ title: 'Order accepted', body: `${r} accepted your order #${n}.` }),
    PREPARING: (n) => ({ title: 'Being prepared 🔥', body: `Your order #${n} is in the kitchen.` }),
    READY: (n, r) => ({
      title: 'Your order is ready!',
      body: `Order #${n} is waiting for you at ${r}.`,
    }),
    COMPLETED: (n) => ({ title: 'Enjoy your meal!', body: `Order #${n} picked up. Thank you!` }),
    CANCELLED: (n) => ({ title: 'Order cancelled', body: `Order #${n} was cancelled.` }),
  },
  ar: {
    CONFIRMED: (n, r) => ({ title: 'تم قبول طلبك', body: `قبل ${r} طلبك رقم ${n}.` }),
    PREPARING: (n) => ({ title: 'قيد التحضير 🔥', body: `طلبك رقم ${n} في المطبخ.` }),
    READY: (n, r) => ({ title: 'طلبك جاهز!', body: `الطلب رقم ${n} في انتظارك في ${r}.` }),
    COMPLETED: (n) => ({ title: 'بالهناء والشفاء!', body: `تم استلام الطلب رقم ${n}. شكرا!` }),
    CANCELLED: (n) => ({ title: 'تم إلغاء الطلب', body: `تم إلغاء الطلب رقم ${n}.` }),
  },
};

export function orderStatusMessage(
  locale: string,
  status: OrderStatus,
  number: string,
  restaurant: string,
): Message | null {
  const table = MESSAGES[(['fr', 'en', 'ar'].includes(locale) ? locale : 'fr') as Locale];
  return table[status]?.(number, restaurant) ?? null;
}
