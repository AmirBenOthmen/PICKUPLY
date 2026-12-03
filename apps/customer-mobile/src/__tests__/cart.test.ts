import { cartCount, cartEstimate, lineKey, useCart } from '../lib/cart';

const lablabi = {
  restaurantId: 'r1',
  restaurantName: 'Dar El Lablabi',
  branchId: 'b1',
  branchName: 'Lafayette',
  currency: 'TND',
};
const line = {
  productId: 'p1',
  name: 'Lablabi',
  imageUrl: null,
  extraIds: ['e2', 'e1'],
  extraNames: ['Œuf', 'Câpres'],
  unitPrice: 5300,
  quantity: 1,
};

describe('cart store', () => {
  beforeEach(() => {
    useCart.getState().clear();
  });

  it('merges identical lines regardless of extra order', () => {
    useCart.getState().add(lablabi, line);
    useCart.getState().add(lablabi, { ...line, extraIds: ['e1', 'e2'], quantity: 2 });
    const { lines } = useCart.getState();
    expect(lines).toHaveLength(1);
    expect(lines[0]?.quantity).toBe(3);
    expect(cartCount(lines)).toBe(3);
    expect(cartEstimate(lines)).toBe(15900);
  });

  it('keeps different options and notes as separate lines', () => {
    useCart.getState().add(lablabi, line);
    useCart.getState().add(lablabi, { ...line, variantId: 'v2' });
    useCart.getState().add(lablabi, { ...line, notes: 'sans piment' });
    expect(useCart.getState().lines).toHaveLength(3);
    expect(lineKey({ productId: 'p', extraIds: ['b', 'a'] })).toBe(
      lineKey({ productId: 'p', extraIds: ['a', 'b'] }),
    );
  });

  it('starts a new cart when ordering from another branch', () => {
    useCart.getState().add(lablabi, line);
    useCart.getState().setPromo('LABLABI2');
    useCart
      .getState()
      .add({ ...lablabi, branchId: 'b9', restaurantName: 'Forno' }, { ...line, productId: 'p9' });
    const s = useCart.getState();
    expect(s.lines.map((l) => l.productId)).toEqual(['p9']);
    expect(s.promoCode).toBeNull();
  });

  it('removes lines at zero and clears the restaurant when empty', () => {
    useCart.getState().add(lablabi, line);
    const key = useCart.getState().lines[0]?.key ?? '';
    useCart.getState().setQuantity(key, 0);
    expect(useCart.getState().lines).toHaveLength(0);
    expect(useCart.getState().restaurant).toBeNull();
  });
});
