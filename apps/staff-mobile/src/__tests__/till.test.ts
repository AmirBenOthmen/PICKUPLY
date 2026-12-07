import type { MenuProduct } from '@pickuply/shared-types';
import {
  itemCount,
  matchesSearch,
  MAX_NOTES,
  MAX_QUANTITY,
  needsOptions,
  newSaleKey,
  quickLine,
  tillReducer,
  toOrderItems,
} from '../lib/till';

const product = (over: Partial<MenuProduct> = {}): MenuProduct => ({
  id: 'p1',
  name: 'Brik',
  description: null,
  imageUrl: null,
  tags: [],
  isFeatured: false,
  price: 3500,
  isAvailable: true,
  prepMinutes: 8,
  variants: [],
  extraGroups: [],
  ...over,
});

describe('till cart', () => {
  it('merges identical choices into one line and keeps different choices apart', () => {
    let lines = tillReducer([], { type: 'add', line: quickLine(product()) });
    lines = tillReducer(lines, { type: 'add', line: quickLine(product()) });
    expect(lines).toHaveLength(1);
    expect(lines[0]?.quantity).toBe(2);

    const withCheese = { ...quickLine(product()), extraIds: ['x2', 'x1'], extraNames: ['A', 'B'] };
    lines = tillReducer(lines, { type: 'add', line: withCheese });
    lines = tillReducer(lines, {
      type: 'add',
      line: { ...withCheese, extraIds: ['x1', 'x2'] },
    });
    expect(lines).toHaveLength(2);
    expect(itemCount(lines)).toBe(4);
  });

  it('caps quantities, removes lines at zero and clears', () => {
    let lines = tillReducer([], { type: 'add', line: quickLine(product()) });
    const key = lines[0]?.key ?? '';
    lines = tillReducer(lines, { type: 'setQuantity', key, quantity: 99 });
    expect(lines[0]?.quantity).toBe(MAX_QUANTITY);
    expect(tillReducer(lines, { type: 'setQuantity', key, quantity: 0 })).toEqual([]);
    expect(tillReducer(lines, { type: 'clear' })).toEqual([]);
  });

  it('sends only ids and quantities to the server, never prices', () => {
    const lines = tillReducer([], { type: 'add', line: quickLine(product()) });
    expect(toOrderItems(lines)).toEqual([{ productId: 'p1', extraIds: [], quantity: 1 }]);
  });

  it('adds simple products in one tap and asks for options otherwise', () => {
    const variant = (id: string, isDefault: boolean, isAvailable = true) => ({
      id,
      name: id,
      priceDelta: id === 'L' ? 2000 : 0,
      isDefault,
      isAvailable,
    });
    expect(needsOptions(product())).toBe(false);
    expect(needsOptions(product({ variants: [variant('M', true), variant('L', false)] }))).toBe(
      true,
    );
    // Only one variant still on sale: nothing to choose.
    const single = product({ variants: [variant('M', true, false), variant('L', false)] });
    expect(needsOptions(single)).toBe(false);
    expect(quickLine(single)).toMatchObject({ variantId: 'L', unitPrice: 5500 });
    expect(
      needsOptions(
        product({
          extraGroups: [{ id: 'g', name: 'Sauces', minSelect: 0, maxSelect: 2, extras: [] }],
        }),
      ),
    ).toBe(true);
  });

  it('keeps a remark on its own line and sends it to the kitchen', () => {
    let lines = tillReducer([], { type: 'add', line: quickLine(product()) });
    const key = lines[0]?.key ?? '';
    lines = tillReducer(lines, { type: 'setNotes', key, notes: '  sans oignon ' });
    // The next Brik is a plain one: it must not inherit the remark.
    lines = tillReducer(lines, { type: 'add', line: quickLine(product()) });
    expect(lines).toHaveLength(2);
    expect(new Set(lines.map((l) => l.key)).size).toBe(2);
    expect(toOrderItems(lines)).toEqual([
      { productId: 'p1', extraIds: [], quantity: 1, notes: 'sans oignon' },
      { productId: 'p1', extraIds: [], quantity: 1 },
    ]);
    lines = tillReducer(lines, { type: 'setNotes', key, notes: 'x'.repeat(500) });
    expect(lines[0]?.notes).toHaveLength(MAX_NOTES);
  });

  it('finds products without caring about case or accents', () => {
    const brik = product({ name: 'Brik à l’œuf', description: 'Thon, câpres' });
    expect(matchesSearch(brik, '')).toBe(true);
    expect(matchesSearch(brik, 'BRIK A')).toBe(true);
    expect(matchesSearch(brik, 'capres')).toBe(true);
    expect(matchesSearch(brik, 'pizza')).toBe(false);
  });

  it('creates a new idempotency key for every sale', () => {
    const a = newSaleKey();
    expect(a.length).toBeGreaterThanOrEqual(8);
    expect(newSaleKey()).not.toBe(a);
  });
});
