import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import QRCode from 'qrcode';
import {
  ACTIVE_ORDER_STATUSES,
  canItemTransition,
  canTransition,
  ITEM_EDITABLE_ORDER_STATUSES,
  type OrderStatus,
  orderStatusFromItems,
} from '@pickuply/shared-types';
import type {
  CounterOrderInput,
  CreateOrderInput,
  OrderItemStatusInput,
  OrderListQuery,
  OrderTransitionInput,
  QuoteOrderInput,
  ReviewInput,
} from '@pickuply/validation';
import { AuditService } from '../../common/audit/audit.service.js';
import { AccessService } from '../../common/auth/access.service.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { Permission } from '../../common/auth/permissions.js';
import { AppError, conflict, notFound } from '../../common/http/app-error.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { isOpenAt, localDay } from '../../domain/opening-hours.js';
import { estimatePrepMinutes } from '../../domain/prep-estimate.js';
import { computeDiscount, priceCart, PricingError } from '../../domain/pricing.js';
import {
  createTrackingId,
  signTrackingToken,
  verifyTrackingToken,
} from '../../domain/tracking-token.js';
import { Prisma, type ActorType } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CatalogLoader } from '../menu/catalog-loader.js';
import { orderStatusMessage } from '../notifications/messages.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type { PageLang } from '../tracking-page/render.js';
import { renderReceipt } from './receipt.js';

/** 1 loyalty point per 1 TND (1000 millimes) spent on completed orders. */
const POINTS_PER_MINOR_UNIT = 1 / 1000;
const HISTORY_SAMPLE = 30;
const HISTORY_MIN_SAMPLES = 5;

const orderInclude = {
  items: { include: { extras: true }, orderBy: { id: 'asc' } },
  statusHistory: { orderBy: { createdAt: 'asc' } },
  payments: { orderBy: { createdAt: 'desc' }, take: 1 },
  review: true,
  branch: {
    select: {
      id: true,
      name: true,
      street: true,
      city: true,
      phone: true,
      latitude: true,
      longitude: true,
    },
  },
  restaurant: { select: { id: true, name: true, slug: true, logoUrl: true } },
  customer: { select: { id: true, firstName: true, lastName: true, phone: true, locale: true } },
} satisfies Prisma.OrderInclude;
type FullOrder = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

type Audience = 'customer' | 'staff';

const pricingFailure = (e: PricingError) =>
  new AppError(e.code, e.message, HttpStatus.UNPROCESSABLE_ENTITY, e.details);

/** Snapshot of priced cart lines (names and prices are frozen at order time). */
const orderLines = (lines: ReturnType<typeof priceCart>['lines']) =>
  lines.map((l) => ({
    productId: l.productId,
    variantId: l.variantId,
    productName: l.productName,
    variantName: l.variantName,
    unitPrice: l.unitPrice,
    quantity: l.quantity,
    lineTotal: l.lineTotal,
    notes: l.notes,
    extras: {
      create: l.extras.map((e) => ({
        extraId: e.extraId,
        name: e.name,
        priceDelta: e.priceDelta,
      })),
    },
  }));

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly catalog: CatalogLoader,
    private readonly realtime: RealtimeService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  // ───────────────────────────── Customer ─────────────────────────────

  /** Prices a cart without creating anything (cart screen, checkout). */
  async quote(user: AuthUser | undefined, input: QuoteOrderInput, now = new Date()) {
    const branch = await this.orderableBranch(input.branchId, now, false);
    return this.price(branch, user?.id ?? null, input, now);
  }

  async create(
    user: AuthUser,
    input: CreateOrderInput,
    idempotencyKey: string | undefined,
    now = new Date(),
  ) {
    if (!this.env.REMOTE_ORDERING_ENABLED) {
      throw new AppError(
        'REMOTE_ORDERING_DISABLED',
        'Ordering from the app is not available: please order at the counter',
        HttpStatus.FORBIDDEN,
      );
    }
    if (idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: { customerId_idempotencyKey: { customerId: user.id, idempotencyKey } },
        include: orderInclude,
      });
      if (existing) return this.view(existing, 'customer');
    }

    const branch = await this.orderableBranch(input.branchId, now, true);
    const priced = await this.price(branch, user.id, input, now);

    let order: FullOrder;
    try {
      order = await this.prisma.$transaction(async (tx) => {
        const number = await this.nextOrderNumber(tx, branch, now);

        if (priced.promotionId) {
          // Atomic guard against exceeding the usage limit under concurrency.
          const claimed = await tx.$executeRaw`
            UPDATE "Promotion" SET "usedCount" = "usedCount" + 1
            WHERE id = ${priced.promotionId}::uuid AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")`;
          if (claimed === 0)
            throw new PricingError('PROMO_EXHAUSTED', 'This code has reached its usage limit');
        }

        const created = await tx.order.create({
          data: {
            number,
            customerId: user.id,
            restaurantId: branch.restaurantId,
            branchId: branch.id,
            currency: branch.restaurant.currency,
            subtotal: priced.subtotal,
            discountTotal: priced.discount,
            serviceFee: priced.serviceFee,
            total: priced.total,
            paymentMethod: input.paymentMethod,
            notes: input.notes ?? null,
            promotionId: priced.promotionId,
            idempotencyKey: idempotencyKey ?? null,
            trackingId: createTrackingId(),
            estimatedPrepMinutes: priced.estimate.minutes,
            estimatedReadyAt: new Date(now.getTime() + priced.estimate.minutes * 60_000),
            items: { create: orderLines(priced.lines) },
            statusHistory: {
              create: { toStatus: 'PENDING', actorType: 'CUSTOMER', changedById: user.id },
            },
            payments: {
              create: {
                method: input.paymentMethod,
                provider: input.paymentMethod === 'CASH_ON_PICKUP' ? 'cash' : 'pending',
                amount: priced.total,
                currency: branch.restaurant.currency,
              },
            },
          },
          include: orderInclude,
        });
        return created;
      });
    } catch (error) {
      if (error instanceof PricingError) throw pricingFailure(error);
      // Two identical requests raced: return the one that won.
      if (
        idempotencyKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.order.findUnique({
          where: { customerId_idempotencyKey: { customerId: user.id, idempotencyKey } },
          include: orderInclude,
        });
        if (existing) return this.view(existing, 'customer');
      }
      throw error;
    }

    this.realtime.orderCreated(order);
    return this.view(order, 'customer');
  }

  // ───────────────────────────── Counter (till) ─────────────────────────────

  /**
   * A cashier enters the order of a walk-in customer and takes the payment. The order is paid
   * and goes straight to the kitchen (CONFIRMED); the customer gets a ticket with its number
   * and follows it from the table QR code (D-068).
   */
  async createCounter(
    user: AuthUser,
    branchId: string,
    input: CounterOrderInput,
    idempotencyKey: string | undefined,
    now = new Date(),
  ) {
    const access = await this.access.forBranch(user, branchId, Permission.ORDER_SELL);
    if (idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: { cashierId_idempotencyKey: { cashierId: user.id, idempotencyKey } },
        include: orderInclude,
      });
      if (existing) return this.view(existing, 'staff');
    }

    const branch = await this.orderableBranch(branchId, now, false);
    const priced = await this.price(branch, null, { branchId, items: input.items }, now);

    let order: FullOrder;
    try {
      order = await this.prisma.$transaction(async (tx) =>
        tx.order.create({
          data: {
            number: await this.nextOrderNumber(tx, branch, now),
            channel: 'COUNTER',
            cashierId: user.id,
            restaurantId: branch.restaurantId,
            branchId: branch.id,
            status: 'CONFIRMED',
            confirmedAt: now,
            currency: branch.restaurant.currency,
            subtotal: priced.subtotal,
            discountTotal: 0,
            serviceFee: priced.serviceFee,
            total: priced.total,
            paymentMethod: 'CASH_ON_PICKUP',
            notes: input.notes ?? null,
            idempotencyKey: idempotencyKey ?? null,
            trackingId: createTrackingId(),
            estimatedPrepMinutes: priced.estimate.minutes,
            estimatedReadyAt: new Date(now.getTime() + priced.estimate.minutes * 60_000),
            items: { create: orderLines(priced.lines) },
            statusHistory: {
              create: {
                toStatus: 'CONFIRMED',
                actorType: 'STAFF',
                changedById: user.id,
                reason: 'Paid at the counter',
              },
            },
            payments: {
              create: {
                method: 'CASH_ON_PICKUP',
                provider: 'counter',
                status: 'PAID',
                paidAt: now,
                amount: priced.total,
                currency: branch.restaurant.currency,
              },
            },
          },
          include: orderInclude,
        }),
      );
    } catch (error) {
      if (
        idempotencyKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.order.findUnique({
          where: { cashierId_idempotencyKey: { cashierId: user.id, idempotencyKey } },
          include: orderInclude,
        });
        if (existing) return this.view(existing, 'staff');
      }
      throw error;
    }

    await this.audit.record({
      actorId: user.id,
      action: 'order.counter',
      entityType: 'Order',
      entityId: order.id,
      restaurantId: access.restaurantId,
      metadata: { number: order.number, total: order.total },
    });
    this.realtime.orderCreated(order);
    return this.view(order, 'staff');
  }

  /** Public data shown on the table QR page: branch and restaurant names only. */
  async branchPublic(branchId: string) {
    const branch = await this.prisma.restaurantBranch.findFirst({
      where: { id: branchId, deletedAt: null, restaurant: { status: 'ACTIVE', deletedAt: null } },
      select: {
        id: true,
        name: true,
        timezone: true,
        restaurant: { select: { name: true, logoUrl: true } },
      },
    });
    if (!branch) throw notFound('Branch');
    return branch;
  }

  /**
   * Table QR lookup: today's order with this ticket number at this branch. Numbers restart every
   * day, so only orders created today (branch local time) match. Returns the tracking token.
   */
  async trackingByNumber(branchId: string, number: string, now = new Date()) {
    const branch = await this.branchPublic(branchId);
    const day = localDay(now, branch.timezone);
    const [row] = await this.prisma.$queryRaw<{ trackingId: string }[]>`
      SELECT "trackingId" FROM "Order"
      WHERE "branchId" = ${branchId}::uuid AND number = ${number}
        AND "trackingRevokedAt" IS NULL
        AND ("createdAt" AT TIME ZONE ${branch.timezone})::date = ${day}::date
      ORDER BY "createdAt" DESC LIMIT 1`;
    if (!row) {
      throw new AppError(
        'ORDER_NUMBER_NOT_FOUND',
        `No order #${number} today at ${branch.name}`,
        HttpStatus.NOT_FOUND,
        { number },
      );
    }
    return this.trackingUrl(row.trackingId);
  }

  publicConfig() {
    return { remoteOrdering: this.env.REMOTE_ORDERING_ENABLED };
  }

  async listMine(user: AuthUser, query: OrderListQuery) {
    const where: Prisma.OrderWhereInput = {
      customerId: user.id,
      ...(query.status && { status: { in: query.status } }),
    };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          restaurant: { select: { id: true, name: true, slug: true, logoUrl: true } },
          branch: { select: { id: true, name: true } },
          items: { select: { productName: true, quantity: true } },
          review: { select: { rating: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);
    return {
      items: items.map((o) => ({
        id: o.id,
        number: o.number,
        status: o.status,
        total: o.total,
        currency: o.currency,
        createdAt: o.createdAt,
        estimatedReadyAt: o.estimatedReadyAt,
        restaurant: o.restaurant,
        branch: o.branch,
        itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
        summary: o.items.map((i) => `${i.quantity}× ${i.productName}`).join(', '),
        rating: o.review?.rating ?? null,
      })),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async getMine(user: AuthUser, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId: user.id },
      include: orderInclude,
    });
    if (!order) throw notFound('Order');
    return this.view(order, 'customer');
  }

  /** Customers may cancel only before the restaurant accepts the order. */
  async cancelMine(user: AuthUser, orderId: string, reason: string | undefined) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId: user.id },
    });
    if (!order) throw notFound('Order');
    if (order.status !== 'PENDING') {
      throw conflict(
        'CANNOT_CANCEL',
        'The restaurant has already accepted this order; please contact them',
        { status: order.status },
      );
    }
    const updated = await this.applyTransition(order, 'CANCELLED', {
      actorType: 'CUSTOMER',
      actorId: user.id,
      reason: reason ?? 'Cancelled by customer',
    });
    return this.view(updated, 'customer');
  }

  async review(user: AuthUser, orderId: string, input: ReviewInput) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId: user.id },
      include: { review: true },
    });
    if (!order) throw notFound('Order');
    if (order.status !== 'COMPLETED')
      throw conflict('ORDER_NOT_COMPLETED', 'You can review an order after picking it up');
    if (order.review) throw conflict('ALREADY_REVIEWED', 'You already reviewed this order');
    return this.prisma.$transaction(async (tx) => {
      const review = await tx.review.create({
        data: {
          orderId,
          userId: user.id,
          restaurantId: order.restaurantId,
          branchId: order.branchId,
          rating: input.rating,
          comment: input.comment ?? null,
        },
      });
      const agg = await tx.review.aggregate({
        where: { restaurantId: order.restaurantId },
        _avg: { rating: true },
        _count: true,
      });
      await tx.restaurant.update({
        where: { id: order.restaurantId },
        data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count },
      });
      return review;
    });
  }

  // ───────────────────────────── Public tracking ─────────────────────────────

  /** Tracking page data: no customer personal information. */
  async track(token: string) {
    const order = await this.byTrackingToken(token);
    return {
      number: order.number,
      channel: order.channel,
      status: order.status,
      version: order.version,
      createdAt: order.createdAt,
      estimatedPrepMinutes: order.estimatedPrepMinutes,
      estimatedReadyAt: order.estimatedReadyAt,
      restaurant: { name: order.restaurant.name, logoUrl: order.restaurant.logoUrl },
      branch: {
        name: order.branch.name,
        street: order.branch.street,
        city: order.branch.city,
        phone: order.branch.phone,
        latitude: order.branch.latitude,
        longitude: order.branch.longitude,
      },
      timeline: order.statusHistory.map((h) => ({ status: h.toStatus, at: h.createdAt })),
      itemCount: order.items.reduce((s, i) => s + i.quantity, 0),
      items: order.items.map((i) => ({
        name: i.productName,
        variantName: i.variantName,
        quantity: i.quantity,
        status: i.status,
      })),
      pickupInstructions: 'Show this QR code or give your order number at the counter.',
    };
  }

  // ───────────────────────────── Staff ─────────────────────────────

  async listForBranch(user: AuthUser, branchId: string, query: OrderListQuery) {
    await this.access.forBranch(user, branchId, Permission.ORDER_VIEW);
    const where: Prisma.OrderWhereInput = {
      branchId,
      ...(query.status && { status: { in: query.status } }),
      ...(query.q && { number: { contains: query.q.replace(/^#/, '') } }),
      ...((query.from ?? query.to) && {
        createdAt: {
          ...(query.from && { gte: new Date(query.from) }),
          ...(query.to && { lt: new Date(query.to) }),
        },
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        // Oldest first: the kitchen works in arrival order.
        orderBy: {
          createdAt: query.status?.every((s) => ACTIVE_ORDER_STATUSES.includes(s)) ? 'asc' : 'desc',
        },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: orderInclude,
      }),
      this.prisma.order.count({ where }),
    ]);
    return {
      items: items.map((o) => this.view(o, 'staff')),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  /** Dashboard order table: every branch of the restaurant the caller may see. */
  async listForRestaurant(
    user: AuthUser,
    restaurantId: string,
    query: OrderListQuery & { branchId?: string | undefined },
  ) {
    const access = await this.access.forRestaurant(user, restaurantId, Permission.ORDER_VIEW);
    if (query.branchId && access.branchIds !== null && !access.branchIds.includes(query.branchId)) {
      throw new AppError(
        'FORBIDDEN',
        'You do not have access to this branch',
        HttpStatus.FORBIDDEN,
      );
    }
    const where: Prisma.OrderWhereInput = {
      restaurantId,
      ...(query.branchId
        ? { branchId: query.branchId }
        : access.branchIds !== null
          ? { branchId: { in: access.branchIds } }
          : {}),
      ...(query.status && { status: { in: query.status } }),
      ...(query.q && { number: { contains: query.q.replace(/^#/, '') } }),
      ...((query.from ?? query.to) && {
        createdAt: {
          ...(query.from && { gte: new Date(query.from) }),
          ...(query.to && { lt: new Date(query.to) }),
        },
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: orderInclude,
      }),
      this.prisma.order.count({ where }),
    ]);
    return {
      items: items.map((o) => this.view(o, 'staff')),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async getForStaff(user: AuthUser, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: orderInclude,
    });
    if (!order) throw notFound('Order');
    await this.access.forBranch(user, order.branchId, Permission.ORDER_VIEW);
    return this.view(order, 'staff');
  }

  async transition(user: AuthUser, orderId: string, input: OrderTransitionInput) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw notFound('Order');
    // Handing over is the till's job too (D-070); every other change is the kitchen's.
    const access = await this.access.forBranch(
      user,
      order.branchId,
      input.to === 'COMPLETED' ? Permission.ORDER_HANDOVER : Permission.ORDER_MANAGE,
    );
    if (
      input.expectedVersion !== undefined &&
      input.expectedVersion !== order.version &&
      order.status !== input.to
    ) {
      throw conflict('STALE_ORDER', 'This order was updated by someone else', {
        status: order.status,
        version: order.version,
      });
    }
    const updated = await this.applyTransition(order, input.to, {
      actorType: 'STAFF',
      actorId: user.id,
      reason: input.reason ?? null,
    });
    if (input.to === 'CANCELLED') {
      await this.audit.record({
        actorId: user.id,
        action: 'order.cancel',
        entityType: 'Order',
        entityId: orderId,
        restaurantId: access.restaurantId,
        metadata: { reason: input.reason ?? null },
      });
    }
    return this.view(updated, 'staff');
  }

  /**
   * Kitchen progress of one line (D-069). The order follows its lines: it starts with the first
   * line and becomes READY with the last one, through the normal transition (history, realtime,
   * notifications). Every line change bumps the order version so open screens refresh.
   */
  async setItemStatus(
    user: AuthUser,
    orderId: string,
    itemId: string,
    input: OrderItemStatusInput,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: { select: { id: true, status: true } } },
    });
    if (!order) throw notFound('Order');
    await this.access.forBranch(user, order.branchId, Permission.ORDER_MANAGE);
    const item = order.items.find((i) => i.id === itemId);
    // A line of another order is treated like a missing order (no cross-order probing).
    if (!item) throw notFound('Order');
    if (item.status === input.to) {
      // Idempotent: a double tap or a retry is not an error.
      return this.getForStaff(user, orderId);
    }
    if (!ITEM_EDITABLE_ORDER_STATUSES.includes(order.status)) {
      throw conflict(
        'ORDER_ITEM_LOCKED',
        `Order #${order.number} is ${order.status.toLowerCase()}`,
        {
          status: order.status,
        },
      );
    }
    if (input.expectedVersion !== undefined && input.expectedVersion !== order.version) {
      throw conflict('STALE_ORDER', 'This order was updated by someone else', {
        status: order.status,
        version: order.version,
      });
    }
    if (!canItemTransition(item.status, input.to)) {
      throw conflict(
        'INVALID_TRANSITION',
        `Cannot move a line from ${item.status} to ${input.to}`,
        {
          status: item.status,
        },
      );
    }

    const bumped = await this.prisma.$transaction(async (tx) => {
      const line = await tx.orderItem.updateMany({
        where: { id: itemId, orderId, status: item.status },
        data: { status: input.to, statusChangedAt: new Date() },
      });
      const head = await tx.order.updateMany({
        where: { id: orderId, version: order.version, status: order.status },
        data: { version: { increment: 1 } },
      });
      if (line.count === 0 || head.count === 0) {
        const current = await tx.order.findUniqueOrThrow({
          where: { id: orderId },
          select: { status: true, version: true },
        });
        throw conflict('STALE_ORDER', 'This order was updated by someone else', current);
      }
      return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude });
    });

    const next = orderStatusFromItems(
      bumped.status,
      bumped.items.map((i) => i.status),
    );
    if (next) {
      const moved = await this.applyTransition(bumped, next, {
        actorType: 'STAFF',
        actorId: user.id,
        reason: null,
      });
      return this.view(moved, 'staff');
    }
    this.realtime.orderUpdated(bumped);
    return this.view(bumped, 'staff');
  }

  /** Printable customer ticket of a till order, with the table QR code (D-069). */
  async receipt(user: AuthUser, orderId: string, lang: PageLang) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: orderInclude,
    });
    if (!order) throw notFound('Order');
    await this.access.forBranch(user, order.branchId, Permission.ORDER_VIEW);
    const url = `${this.env.PUBLIC_API_URL.replace(/\/$/, '')}/b/${order.branchId}`;
    const qr = await QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
    return { html: renderReceipt(order, lang, qr) };
  }

  /** QR / code pickup validation. Safe against duplicate scans and wrong branches. */
  async pickup(user: AuthUser, branchId: string, token: string) {
    await this.access.forBranch(user, branchId, Permission.ORDER_HANDOVER);
    const order = await this.byTrackingToken(token);
    if (order.branchId !== branchId) {
      throw conflict('ORDER_OTHER_BRANCH', `This order belongs to ${order.branch.name}`, {
        branchName: order.branch.name,
      });
    }
    if (order.status === 'COMPLETED') {
      throw conflict('ALREADY_PICKED_UP', `Order #${order.number} was already picked up`, {
        completedAt: order.completedAt,
        number: order.number,
      });
    }
    if (order.status !== 'READY') {
      throw conflict('ORDER_NOT_READY', `Order #${order.number} is ${order.status.toLowerCase()}`, {
        status: order.status,
        number: order.number,
      });
    }
    const updated = await this.applyTransition(order, 'COMPLETED', {
      actorType: 'STAFF',
      actorId: user.id,
      reason: 'Picked up (QR)',
    });
    await this.audit.record({
      actorId: user.id,
      action: 'order.pickup',
      entityType: 'Order',
      entityId: order.id,
      restaurantId: order.restaurantId,
    });
    return this.view(updated, 'staff');
  }

  async branchStats(user: AuthUser, branchId: string, day: string | undefined) {
    await this.access.forBranch(user, branchId, Permission.ANALYTICS_VIEW);
    const branch = await this.prisma.restaurantBranch.findUniqueOrThrow({
      where: { id: branchId },
      select: { timezone: true },
    });
    const date = day ?? localDay(new Date(), branch.timezone);
    const rows = await this.prisma.$queryRaw<
      { status: OrderStatus; count: bigint; revenue: bigint | null; avg_prep: number | null }[]
    >`
      SELECT status, COUNT(*) AS count, SUM(total) AS revenue,
             AVG(EXTRACT(EPOCH FROM ("readyAt" - "confirmedAt")) / 60)::float8 AS avg_prep
      FROM "Order"
      WHERE "branchId" = ${branchId}::uuid
        AND ("createdAt" AT TIME ZONE ${branch.timezone})::date = ${date}::date
      GROUP BY status`;
    const hourly = await this.prisma.$queryRaw<{ hour: number; count: bigint }[]>`
      SELECT EXTRACT(HOUR FROM ("createdAt" AT TIME ZONE ${branch.timezone}))::int AS hour, COUNT(*) AS count
      FROM "Order"
      WHERE "branchId" = ${branchId}::uuid
        AND ("createdAt" AT TIME ZONE ${branch.timezone})::date = ${date}::date
      GROUP BY 1 ORDER BY 1`;
    const by = (s: OrderStatus) => rows.find((r) => r.status === s);
    const total = rows.reduce((s, r) => s + Number(r.count), 0);
    const preps = rows.filter((r) => r.avg_prep !== null);
    const weighted = preps.reduce((s, r) => s + (r.avg_prep ?? 0) * Number(r.count), 0);
    const weight = preps.reduce((s, r) => s + Number(r.count), 0);
    return {
      date,
      totalOrders: total,
      completed: Number(by('COMPLETED')?.count ?? 0),
      cancelled: Number(by('CANCELLED')?.count ?? 0),
      active: ACTIVE_ORDER_STATUSES.reduce((s, st) => s + Number(by(st)?.count ?? 0), 0),
      revenue: Number(by('COMPLETED')?.revenue ?? 0),
      avgPrepMinutes: weight > 0 ? Math.round((weighted / weight) * 10) / 10 : null,
      hourly: hourly.map((h) => ({ hour: h.hour, count: Number(h.count) })),
    };
  }

  // ───────────────────────────── Internals ─────────────────────────────

  /** Next short order number of the branch for its local day ("001", "002"…), race-free. */
  private async nextOrderNumber(
    tx: Prisma.TransactionClient,
    branch: { id: string; timezone: string },
    now: Date,
  ): Promise<string> {
    const day = localDay(now, branch.timezone);
    const [seq] = await tx.$queryRaw<{ orderSequence: number }[]>`
      UPDATE "RestaurantBranch"
      SET "orderSequence" = CASE WHEN "orderSequenceDay" = ${day} THEN "orderSequence" + 1 ELSE 1 END,
          "orderSequenceDay" = ${day}
      WHERE id = ${branch.id}::uuid
      RETURNING "orderSequence"`;
    return String(seq?.orderSequence ?? 1).padStart(3, '0');
  }

  /**
   * The single place where order status changes. Conditional update on (status, version)
   * makes concurrent or duplicate changes fail cleanly instead of double-applying.
   */
  private async applyTransition(
    order: { id: string; status: OrderStatus; version: number },
    to: OrderStatus,
    actor: { actorType: ActorType; actorId: string | null; reason: string | null },
  ): Promise<FullOrder> {
    if (order.status === to) {
      // Idempotent: repeating the current status (double tap, retry) is not an error.
      return this.prisma.order.findUniqueOrThrow({
        where: { id: order.id },
        include: orderInclude,
      });
    }
    if (!canTransition(order.status, to)) {
      throw conflict('INVALID_TRANSITION', `Cannot move an order from ${order.status} to ${to}`, {
        status: order.status,
      });
    }
    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const estimate = to === 'CONFIRMED' ? await this.reestimate(tx, order.id) : null;
      const res = await tx.order.updateMany({
        where: { id: order.id, status: order.status, version: order.version },
        data: {
          status: to,
          version: { increment: 1 },
          ...(to === 'CONFIRMED' && {
            confirmedAt: now,
            ...(estimate && {
              estimatedPrepMinutes: estimate,
              estimatedReadyAt: new Date(now.getTime() + estimate * 60_000),
            }),
          }),
          ...(to === 'PREPARING' && { preparingAt: now }),
          ...(to === 'READY' && { readyAt: now }),
          ...(to === 'COMPLETED' && { completedAt: now }),
          ...(to === 'CANCELLED' && { cancelledAt: now, cancelReason: actor.reason }),
        },
      });
      if (res.count === 0) {
        const current = await tx.order.findUniqueOrThrow({
          where: { id: order.id },
          select: { status: true, version: true },
        });
        throw conflict('STALE_ORDER', 'This order was updated by someone else', current);
      }
      if (to === 'READY') {
        // "Ready" on the whole order means every line is ready (D-069).
        await tx.orderItem.updateMany({
          where: { orderId: order.id, status: { not: 'READY' } },
          data: { status: 'READY', statusChangedAt: now },
        });
      }
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: to,
          actorType: actor.actorType,
          changedById: actor.actorId,
          reason: actor.reason,
        },
      });
      const full = await tx.order.findUniqueOrThrow({
        where: { id: order.id },
        include: orderInclude,
      });
      if (to === 'COMPLETED') await this.onCompleted(tx, full, now);
      if (to === 'CANCELLED') await this.onCancelled(tx, full);
      return tx.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
    });

    this.realtime.orderUpdated(updated);
    // Counter orders have no customer account: they follow the order on the table QR page.
    if (!updated.customer || !updated.customerId) return updated;
    const message = orderStatusMessage(
      updated.customer.locale,
      to,
      updated.number,
      updated.restaurant.name,
    );
    if (message && actor.actorType !== 'CUSTOMER') {
      await this.notifications.notify({
        userId: updated.customerId,
        type: `order.${to.toLowerCase()}`,
        ...message,
        data: { orderId: updated.id, status: to },
      });
    }
    return updated;
  }

  private async onCompleted(tx: Prisma.TransactionClient, order: FullOrder, now: Date) {
    if (order.paymentMethod === 'CASH_ON_PICKUP') {
      await tx.payment.updateMany({
        where: { orderId: order.id, status: 'PENDING' },
        data: { status: 'PAID', paidAt: now },
      });
    }
    const points = Math.floor(order.total * POINTS_PER_MINOR_UNIT);
    if (points > 0 && order.customerId) {
      const account = await tx.loyaltyAccount.upsert({
        where: { userId: order.customerId },
        create: { userId: order.customerId },
        update: {},
      });
      await tx.loyaltyTransaction.create({
        data: {
          accountId: account.id,
          orderId: order.id,
          type: 'EARN',
          points,
          note: `Order #${order.number}`,
        },
      });
      await tx.loyaltyAccount.update({
        where: { id: account.id },
        data: { points: { increment: points }, lifetimePoints: { increment: points } },
      });
    }
  }

  private async onCancelled(tx: Prisma.TransactionClient, order: FullOrder) {
    await tx.payment.updateMany({
      where: { orderId: order.id, status: 'PENDING' },
      data: { status: 'FAILED' },
    });
    if (order.promotionId) {
      await tx.promotion.updateMany({
        where: { id: order.promotionId, usedCount: { gt: 0 } },
        data: { usedCount: { decrement: 1 } },
      });
    }
  }

  private async reestimate(tx: Prisma.TransactionClient, orderId: string): Promise<number> {
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        items: { include: { product: { select: { prepMinutes: true } } } },
        branch: { select: { basePrepMinutes: true } },
      },
    });
    const [ahead, history] = await Promise.all([
      tx.order.count({
        where: {
          branchId: order.branchId,
          status: { in: ['CONFIRMED', 'PREPARING'] },
          id: { not: orderId },
        },
      }),
      this.historicalPrep(tx, order.branchId),
    ]);
    return estimatePrepMinutes({
      basePrepMinutes: order.branch.basePrepMinutes,
      itemPrepMinutes: order.items.map((i) => i.product.prepMinutes),
      totalQuantity: order.items.reduce((s, i) => s + i.quantity, 0),
      activeOrdersAhead: ahead,
      historicalAvgMinutes: history,
    }).minutes;
  }

  private async historicalPrep(
    db: Prisma.TransactionClient,
    branchId: string,
  ): Promise<number | null> {
    const [row] = await db.$queryRaw<{ avg: number | null; n: bigint }[]>`
      SELECT AVG(m)::float8 AS avg, COUNT(*) AS n FROM (
        SELECT EXTRACT(EPOCH FROM ("readyAt" - "confirmedAt")) / 60 AS m
        FROM "Order"
        WHERE "branchId" = ${branchId}::uuid AND "readyAt" IS NOT NULL AND "confirmedAt" IS NOT NULL
        ORDER BY "readyAt" DESC LIMIT ${HISTORY_SAMPLE}
      ) recent`;
    return row && Number(row.n) >= HISTORY_MIN_SAMPLES && row.avg !== null ? row.avg : null;
  }

  private async orderableBranch(branchId: string, now: Date, requireOpen: boolean) {
    const branch = await this.prisma.restaurantBranch.findFirst({
      where: { id: branchId, deletedAt: null, restaurant: { status: 'ACTIVE', deletedAt: null } },
      include: { openingHours: true, restaurant: { select: { currency: true } } },
    });
    if (!branch) throw notFound('Branch');
    if (
      requireOpen &&
      (!branch.acceptingOrders || !isOpenAt(branch.openingHours, now, branch.timezone))
    ) {
      throw conflict('BRANCH_CLOSED', 'This restaurant is not taking orders right now');
    }
    return branch;
  }

  private async price(
    branch: {
      id: string;
      restaurantId: string;
      basePrepMinutes: number;
      restaurant: { currency: string };
    },
    customerId: string | null,
    input: QuoteOrderInput,
    now: Date,
  ) {
    const catalog = await this.catalog.forBranch(
      branch.restaurantId,
      branch.id,
      input.items.map((i) => i.productId),
    );
    try {
      const { lines, subtotal } = priceCart(input.items, catalog);
      let discount = 0;
      let promotionId: string | null = null;
      if (input.promoCode) {
        const promo = await this.prisma.promotion.findUnique({
          where: {
            restaurantId_code: { restaurantId: branch.restaurantId, code: input.promoCode },
          },
        });
        if (!promo) throw new PricingError('PROMO_INVALID', 'This code is not valid');
        const uses = customerId
          ? await this.prisma.order.count({
              where: { customerId, promotionId: promo.id, status: { not: 'CANCELLED' } },
            })
          : 0;
        discount = computeDiscount(subtotal, promo, now, uses);
        promotionId = promo.id;
      }
      const [ahead, history] = await Promise.all([
        this.prisma.order.count({
          where: { branchId: branch.id, status: { in: ['PENDING', 'CONFIRMED', 'PREPARING'] } },
        }),
        this.historicalPrep(this.prisma, branch.id),
      ]);
      const estimate = estimatePrepMinutes({
        basePrepMinutes: branch.basePrepMinutes,
        itemPrepMinutes: lines.map((l) => l.prepMinutes),
        totalQuantity: lines.reduce((s, l) => s + l.quantity, 0),
        activeOrdersAhead: ahead,
        historicalAvgMinutes: history,
      });
      const serviceFee = this.env.SERVICE_FEE;
      return {
        currency: branch.restaurant.currency,
        lines,
        subtotal,
        discount,
        serviceFee,
        total: Math.max(0, subtotal - discount + serviceFee),
        promotionId,
        estimate,
      };
    } catch (error) {
      if (error instanceof PricingError) throw pricingFailure(error);
      throw error;
    }
  }

  private async byTrackingToken(token: string): Promise<FullOrder> {
    const trackingId = verifyTrackingToken(token, this.env.TRACKING_TOKEN_SECRET);
    const order = trackingId
      ? await this.prisma.order.findUnique({ where: { trackingId }, include: orderInclude })
      : null;
    if (!order || order.trackingRevokedAt) {
      throw new AppError('INVALID_TRACKING_TOKEN', 'This code is not valid', HttpStatus.NOT_FOUND);
    }
    return order;
  }

  trackingUrl(trackingId: string): { token: string; url: string } {
    const token = signTrackingToken(trackingId, this.env.TRACKING_TOKEN_SECRET);
    return { token, url: `${this.env.PUBLIC_TRACKING_BASE_URL.replace(/\/$/, '')}/${token}` };
  }

  private view(o: FullOrder, audience: Audience) {
    const payment = o.payments[0];
    return {
      id: o.id,
      number: o.number,
      channel: o.channel,
      status: o.status,
      version: o.version,
      restaurant: o.restaurant,
      branch: o.branch,
      items: o.items.map((i) => ({
        id: i.id,
        productId: i.productId,
        variantId: i.variantId,
        productName: i.productName,
        variantName: i.variantName,
        extras: i.extras.map((e) => ({
          extraId: e.extraId,
          name: e.name,
          priceDelta: e.priceDelta,
        })),
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        lineTotal: i.lineTotal,
        notes: i.notes,
        status: i.status,
        statusChangedAt: i.statusChangedAt,
      })),
      currency: o.currency,
      subtotal: o.subtotal,
      discountTotal: o.discountTotal,
      serviceFee: o.serviceFee,
      total: o.total,
      paymentMethod: o.paymentMethod,
      paymentStatus: payment?.status ?? 'PENDING',
      notes: o.notes,
      estimatedPrepMinutes: o.estimatedPrepMinutes,
      estimatedReadyAt: o.estimatedReadyAt,
      createdAt: o.createdAt,
      confirmedAt: o.confirmedAt,
      preparingAt: o.preparingAt,
      readyAt: o.readyAt,
      completedAt: o.completedAt,
      cancelledAt: o.cancelledAt,
      cancelReason: o.cancelReason,
      statusHistory: o.statusHistory.map((h) => ({
        from: h.fromStatus,
        to: h.toStatus,
        actorType: h.actorType,
        reason: h.reason,
        at: h.createdAt,
      })),
      review: o.review && { rating: o.review.rating, comment: o.review.comment },
      ...(audience === 'customer'
        ? { tracking: o.trackingRevokedAt ? null : this.trackingUrl(o.trackingId) }
        : {
            // Staff see what they need to hand over the order, nothing more.
            customer: o.customer && {
              firstName: o.customer.firstName,
              lastInitial: o.customer.lastName.charAt(0),
              phone: o.customer.phone,
            },
          }),
    };
  }
}
