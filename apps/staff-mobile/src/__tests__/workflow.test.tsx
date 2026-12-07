import { ACTIVE_ORDER_STATUSES, canTransition, type OrderView } from '@pickuply/shared-types';
import { ThemeProvider } from '@pickuply/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { NEXT, Ticket } from '../components/ticket';
import '../i18n';

jest.mock('react-native-reanimated', () => jest.requireActual<object>('./mocks/reanimated'));
jest.mock('expo-haptics', () => ({
  impactAsync: () => Promise.resolve(),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

describe('kitchen workflow', () => {
  it('offers exactly one allowed next step for every active status', () => {
    for (const status of ACTIVE_ORDER_STATUSES) {
      const next = NEXT[status];
      expect(next).toBeDefined();
      if (next) expect(canTransition(status, next.to)).toBe(true);
    }
    expect(NEXT.COMPLETED).toBeUndefined();
    expect(NEXT.CANCELLED).toBeUndefined();
  });
});

const order = (over: Partial<OrderView> = {}): OrderView => ({
  id: 'o1',
  number: '042',
  channel: 'APP',
  status: 'PREPARING',
  version: 2,
  restaurant: { id: 'r', name: 'Dar El Lablabi', slug: 'dar', logoUrl: null },
  branch: {
    id: 'b',
    name: 'Lafayette',
    street: '',
    city: '',
    phone: null,
    latitude: 0,
    longitude: 0,
  },
  items: [
    {
      id: 'i1',
      productId: 'p',
      variantId: null,
      productName: 'Lablabi',
      variantName: 'Avec thon',
      extras: [{ extraId: 'e', name: 'Œuf poché', priceDelta: 800 }],
      unitPrice: 6800,
      quantity: 2,
      lineTotal: 13600,
      notes: 'Sans piment',
      status: 'PREPARING',
      statusChangedAt: null,
    },
  ],
  currency: 'TND',
  subtotal: 13600,
  discountTotal: 0,
  serviceFee: 0,
  total: 13600,
  paymentMethod: 'CASH_ON_PICKUP',
  paymentStatus: 'PENDING',
  notes: null,
  estimatedPrepMinutes: 10,
  estimatedReadyAt: new Date(Date.now() + 5 * 60_000).toISOString(),
  createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
  confirmedAt: null,
  preparingAt: null,
  readyAt: null,
  completedAt: null,
  cancelledAt: null,
  cancelReason: null,
  statusHistory: [],
  review: null,
  customer: { firstName: 'Amel', lastInitial: 'B', phone: null },
  ...over,
});

describe('Ticket', () => {
  const renderTicket = async (o: OrderView, onAdvance = jest.fn()) => {
    await render(
      <ThemeProvider>
        <Ticket
          order={o}
          now={Date.now()}
          busy={false}
          onAdvance={onAdvance}
          onReject={jest.fn()}
        />
      </ThemeProvider>,
    );
    return onAdvance;
  };

  it('shows items, options, notes and the next action', async () => {
    const onAdvance = await renderTicket(order());
    expect(screen.getByText('#042')).toBeTruthy();
    expect(screen.getByText('Lablabi · Avec thon')).toBeTruthy();
    expect(screen.getByText('+ Œuf poché')).toBeTruthy();
    expect(screen.getByText('“Sans piment”')).toBeTruthy();
    expect(screen.queryByText('En retard')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Marquer prête' }));
    expect(onAdvance).toHaveBeenCalledTimes(1);
  });

  it('flags orders running past their estimate', async () => {
    await renderTicket(
      order({ estimatedReadyAt: new Date(Date.now() - 8 * 60_000).toISOString() }),
    );
    expect(screen.getByText('En retard')).toBeTruthy();
  });

  const twoLines = (over: Partial<OrderView> = {}) => {
    const base = order(over);
    const first = base.items[0];
    if (!first) throw new Error('fixture');
    return {
      ...base,
      items: [
        { ...first, status: 'READY' as const },
        {
          ...first,
          id: 'i2',
          productName: 'Thé',
          variantName: null,
          notes: null,
          status: 'PENDING' as const,
        },
      ],
    };
  };

  it('gives each line of a multi-item order its own status button (D-069)', async () => {
    const onItem = jest.fn();
    await render(
      <ThemeProvider>
        <Ticket
          order={twoLines()}
          now={Date.now()}
          busy={false}
          onAdvance={jest.fn()}
          onReject={jest.fn()}
          onItem={onItem}
        />
      </ThemeProvider>,
    );
    expect(screen.getByText('1/2 articles prêts')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Statut : En attente' }));
    expect(onItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'o1' }), 'i2', 'PREPARING');
    // Tapping a ready line undoes it.
    await fireEvent.press(screen.getByRole('button', { name: 'Statut : Prêt' }));
    expect(onItem).toHaveBeenLastCalledWith(expect.anything(), 'i1', 'PREPARING');
  });

  it('shows a cashier the kitchen read-only, with only the hand-over button (D-070)', async () => {
    const onItem = jest.fn();
    const onAdvance = jest.fn();
    await render(
      <ThemeProvider>
        <Ticket
          order={twoLines()}
          now={Date.now()}
          busy={false}
          onAdvance={onAdvance}
          onReject={jest.fn()}
          onItem={onItem}
          canCook={false}
        />
      </ThemeProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Marquer prête' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Statut : En attente' }));
    expect(onItem).not.toHaveBeenCalled();
  });

  it('keeps single-line orders simple and locks lines once the order is ready', async () => {
    await renderTicket(order());
    expect(screen.queryByText(/articles prêts/)).toBeNull();

    const onItem = jest.fn();
    await render(
      <ThemeProvider>
        <Ticket
          order={twoLines({ status: 'READY' })}
          now={Date.now()}
          busy={false}
          onAdvance={jest.fn()}
          onReject={jest.fn()}
          onItem={onItem}
        />
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Statut : En attente' }));
    expect(onItem).not.toHaveBeenCalled();
  });
});
