import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistStorage } from './storage';

export interface CartLine {
  /** Same product + options = same line. */
  key: string;
  productId: string;
  name: string;
  imageUrl: string | null;
  variantId?: string;
  variantName?: string;
  extraIds: string[];
  extraNames: string[];
  /** Display estimate only; the server prices the order (POST /orders/quote). */
  unitPrice: number;
  quantity: number;
  notes?: string;
}

export interface CartRestaurant {
  restaurantId: string;
  restaurantName: string;
  branchId: string;
  branchName: string;
  currency: string;
}

interface CartState {
  restaurant: CartRestaurant | null;
  lines: CartLine[];
  promoCode: string | null;
  add: (restaurant: CartRestaurant, line: Omit<CartLine, 'key'>) => void;
  setQuantity: (key: string, quantity: number) => void;
  setPromo: (code: string | null) => void;
  clear: () => void;
}

export const lineKey = (l: Pick<CartLine, 'productId' | 'variantId' | 'extraIds' | 'notes'>) =>
  [l.productId, l.variantId ?? '', [...l.extraIds].sort().join('+'), l.notes ?? ''].join('|');

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      restaurant: null,
      lines: [],
      promoCode: null,
      add: (restaurant, line) => {
        set((s) => {
          // A cart belongs to one branch: switching restaurant starts a new cart (UI confirms first).
          const same = s.restaurant?.branchId === restaurant.branchId;
          const lines = same ? s.lines : [];
          const key = lineKey(line);
          const existing = lines.find((l) => l.key === key);
          return {
            restaurant,
            promoCode: same ? s.promoCode : null,
            lines: existing
              ? lines.map((l) =>
                  l.key === key ? { ...l, quantity: Math.min(50, l.quantity + line.quantity) } : l,
                )
              : [...lines, { ...line, key }],
          };
        });
      },
      setQuantity: (key, quantity) => {
        set((s) => {
          const lines =
            quantity <= 0
              ? s.lines.filter((l) => l.key !== key)
              : s.lines.map((l) => (l.key === key ? { ...l, quantity } : l));
          return lines.length === 0 ? { lines, restaurant: null, promoCode: null } : { lines };
        });
      },
      setPromo: (promoCode) => {
        set({ promoCode });
      },
      clear: () => {
        set({ lines: [], restaurant: null, promoCode: null });
      },
    }),
    { name: 'pickuply.cart', storage: persistStorage },
  ),
);

export const cartCount = (lines: CartLine[]) => lines.reduce((s, l) => s + l.quantity, 0);
export const cartEstimate = (lines: CartLine[]) =>
  lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
