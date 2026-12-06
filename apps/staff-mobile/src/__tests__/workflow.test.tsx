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
});
