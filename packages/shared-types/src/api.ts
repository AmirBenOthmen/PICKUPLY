import type {
  MemberRole,
  OrderChannel,
  OrderItemStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PlatformRole,
  PromotionType,
  RestaurantStatus,
} from './enums.js';

/** Response contracts of the PICKUPLY API (dates are ISO strings on the wire). */
export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
  requestId?: string;
}

export interface Tokens {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  locale: string;
  platformRole: PlatformRole;
  createdAt: string;
}

export interface AuthResponse {
  user: PublicUser;
  tokens: Tokens;
}

export interface Me extends PublicUser {
  loyalty: { points: number; lifetimePoints: number };
  memberships: {
    id: string;
    role: MemberRole;
    restaurant: {
      id: string;
      name: string;
      slug: string;
      logoUrl: string | null;
      status: RestaurantStatus;
    };
  }[];
}

export interface Cuisine {
  id: string;
  slug: string;
  name: string;
  icon: string;
}

export interface RestaurantSummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  ratingAvg: number;
  ratingCount: number;
  cuisines: { slug: string; name: string; icon: string }[];
  isOpen: boolean;
  distanceKm: number | null;
  prepMinutes: number;
  branchCount: number;
  nearestBranch: { id: string; name: string; city: string } | null;
}

export interface PromotionSummary {
  id: string;
  code: string;
  title: string;
  description: string | null;
  type: PromotionType;
  value: number;
  minSubtotal: number;
  endsAt: string | null;
}

export interface BranchPublic {
  id: string;
  name: string;
  street: string;
  city: string;
  governorate: string;
  postalCode: string | null;
  latitude: number;
  longitude: number;
  phone: string | null;
  acceptingOrders: boolean;
  isOpen: boolean;
  prepMinutes: number;
  openingHours: { dayOfWeek: number; opensAt: string; closesAt: string }[];
}

export interface RestaurantDetail extends RestaurantSummary {
  phone: string | null;
  email: string | null;
  currency: string;
  promotions: PromotionSummary[];
  branches: BranchPublic[];
}

export interface HomeFeed {
  cuisines: Cuisine[];
  featuredRestaurants: RestaurantSummary[];
  popularProducts: {
    id: string;
    name: string;
    description: string | null;
    imageUrl: string | null;
    price: number;
    restaurant: { id: string; slug: string; name: string };
  }[];
  promotions: (PromotionSummary & {
    restaurant: {
      id: string;
      slug: string;
      name: string;
      coverUrl: string | null;
      logoUrl: string | null;
    };
  })[];
}

export interface MenuExtra {
  id: string;
  name: string;
  priceDelta: number;
  isAvailable: boolean;
}

export interface MenuProduct {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  tags: string[];
  isFeatured: boolean;
  price: number;
  isAvailable: boolean;
  prepMinutes: number;
  variants: {
    id: string;
    name: string;
    priceDelta: number;
    isDefault: boolean;
    isAvailable: boolean;
  }[];
  extraGroups: {
    id: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    extras: MenuExtra[];
  }[];
}

export interface Menu {
  restaurantId: string;
  branchId: string | null;
  currency: string;
  categories: { id: string; name: string; description: string | null; products: MenuProduct[] }[];
}

export interface Quote {
  currency: string;
  lines: {
    productId: string;
    productName: string;
    variantName: string | null;
    extras: { extraId: string; name: string; priceDelta: number }[];
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    notes: string | null;
  }[];
  subtotal: number;
  discount: number;
  serviceFee: number;
  total: number;
  estimate: { minutes: number };
}

export interface OrderItemView {
  id: string;
  productId: string;
  variantId: string | null;
  productName: string;
  variantName: string | null;
  extras: { extraId: string; name: string; priceDelta: number }[];
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  notes: string | null;
  /** Kitchen progress of this line (D-069). */
  status: OrderItemStatus;
  statusChangedAt: string | null;
}

export interface OrderView {
  id: string;
  number: string;
  /** APP = remote order from the customer app; COUNTER = entered and paid at the till. */
  channel: OrderChannel;
  status: OrderStatus;
  version: number;
  restaurant: { id: string; name: string; slug: string; logoUrl: string | null };
  branch: {
    id: string;
    name: string;
    street: string;
    city: string;
    phone: string | null;
    latitude: number;
    longitude: number;
  };
  items: OrderItemView[];
  currency: string;
  subtotal: number;
  discountTotal: number;
  serviceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  notes: string | null;
  estimatedPrepMinutes: number;
  estimatedReadyAt: string | null;
  createdAt: string;
  confirmedAt: string | null;
  preparingAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  statusHistory: {
    from: OrderStatus | null;
    to: OrderStatus;
    actorType: string;
    reason: string | null;
    at: string;
  }[];
  review: { rating: number; comment: string | null } | null;
  /** Customer audience only. */
  tracking?: { token: string; url: string } | null;
  /** Staff audience only; null for counter orders (walk-in customer). */
  customer?: { firstName: string; lastInitial: string; phone: string | null } | null;
}

export interface OrderSummary {
  id: string;
  number: string;
  status: OrderStatus;
  total: number;
  currency: string;
  createdAt: string;
  estimatedReadyAt: string | null;
  restaurant: { id: string; name: string; slug: string; logoUrl: string | null };
  branch: { id: string; name: string };
  itemCount: number;
  summary: string;
  rating: number | null;
}

export interface TrackingItem {
  name: string;
  variantName: string | null;
  quantity: number;
  status: OrderItemStatus;
}

export interface TrackingView {
  number: string;
  status: OrderStatus;
  version: number;
  createdAt: string;
  estimatedPrepMinutes: number;
  estimatedReadyAt: string | null;
  restaurant: { name: string; logoUrl: string | null };
  branch: {
    name: string;
    street: string;
    city: string;
    phone: string | null;
    latitude: number;
    longitude: number;
  };
  channel: OrderChannel;
  timeline: { status: OrderStatus; at: string }[];
  itemCount: number;
  /** Lines and their kitchen progress: product names only, no personal data (D-069). */
  items: TrackingItem[];
  pickupInstructions: string;
}

/** Public, per-branch lookup behind the table QR code (D-068). */
export interface BranchPublicInfo {
  id: string;
  name: string;
  restaurant: { name: string; logoUrl: string | null };
}

/** Client feature switches published by the API. */
export interface PublicConfig {
  /** False when customers order at the till instead of from the app (D-068). */
  remoteOrdering: boolean;
}

export interface Favorites {
  restaurants: {
    id: string;
    slug: string;
    name: string;
    logoUrl: string | null;
    coverUrl: string | null;
    ratingAvg: number;
    ratingCount: number;
  }[];
  products: {
    id: string;
    name: string;
    imageUrl: string | null;
    price: number;
    restaurant: { id: string; name: string };
  }[];
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}
