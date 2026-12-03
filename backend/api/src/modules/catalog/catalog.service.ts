import { Injectable } from '@nestjs/common';
import type { RestaurantSearchQuery } from '@pickuply/validation';
import { notFound } from '../../common/http/app-error.js';
import { boundingBox, distanceKm } from '../../domain/geo.js';
import { isOpenAt, toHHmm } from '../../domain/opening-hours.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CatalogLoader } from '../menu/catalog-loader.js';

const MAX_CANDIDATES = 300;
const isUuid = (v: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

const restaurantInclude = {
  cuisines: { include: { cuisine: true } },
  branches: {
    where: { deletedAt: null },
    include: { openingHours: { orderBy: [{ dayOfWeek: 'asc' }, { opensAt: 'asc' }] } },
  },
} satisfies Prisma.RestaurantInclude;
type RestaurantWithBranches = Prisma.RestaurantGetPayload<{ include: typeof restaurantInclude }>;

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogLoader,
  ) {}

  cuisines() {
    return this.prisma.cuisine.findMany({ orderBy: { position: 'asc' } });
  }

  /** Data for the customer home screen in one request. */
  async home(now = new Date()) {
    const since = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
    const [restaurants, popular, promotions, cuisines] = await Promise.all([
      this.prisma.restaurant.findMany({
        where: { status: 'ACTIVE', deletedAt: null, branches: { some: { deletedAt: null } } },
        include: restaurantInclude,
        orderBy: [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }],
        take: 12,
      }),
      this.prisma.orderItem.groupBy({
        by: ['productId'],
        where: { order: { createdAt: { gte: since }, status: { not: 'CANCELLED' } } },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 12,
      }),
      this.prisma.promotion.findMany({
        where: {
          isActive: true,
          restaurant: { status: 'ACTIVE', deletedAt: null },
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }],
        },
        include: {
          restaurant: {
            select: { id: true, slug: true, name: true, coverUrl: true, logoUrl: true },
          },
        },
        take: 10,
        orderBy: { createdAt: 'desc' },
      }),
      this.cuisines(),
    ]);

    const productWhere: Prisma.ProductWhereInput = {
      deletedAt: null,
      isAvailable: true,
      restaurant: { status: 'ACTIVE', deletedAt: null },
    };
    const popularIds = popular.map((p) => p.productId);
    const products = await this.prisma.product.findMany({
      where:
        popularIds.length > 0
          ? { ...productWhere, id: { in: popularIds } }
          : { ...productWhere, isFeatured: true },
      include: { restaurant: { select: { id: true, slug: true, name: true } } },
      take: 12,
    });
    const rank = new Map(popularIds.map((id, i) => [id, i]));
    products.sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99));

    return {
      cuisines,
      featuredRestaurants: restaurants.map((r) => this.summary(r, now, null)),
      popularProducts: products.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        imageUrl: p.imageUrl,
        price: p.price,
        restaurant: p.restaurant,
      })),
      promotions: promotions.map((p) => ({
        id: p.id,
        code: p.code,
        title: p.title,
        description: p.description,
        type: p.type,
        value: p.value,
        minSubtotal: p.minSubtotal,
        endsAt: p.endsAt,
        restaurant: p.restaurant,
      })),
    };
  }

  async search(query: RestaurantSearchQuery, now = new Date()) {
    const hasLocation = query.lat !== undefined && query.lng !== undefined;
    const box = hasLocation ? boundingBox(query.lat ?? 0, query.lng ?? 0, query.radiusKm) : null;
    const contains = (v: string) => ({ contains: v, mode: 'insensitive' as const });

    const where: Prisma.RestaurantWhereInput = {
      status: 'ACTIVE',
      deletedAt: null,
      branches: {
        some: {
          deletedAt: null,
          ...(box && {
            latitude: { gte: box.minLat, lte: box.maxLat },
            longitude: { gte: box.minLng, lte: box.maxLng },
          }),
        },
      },
      ...(query.cuisine && { cuisines: { some: { cuisine: { slug: query.cuisine } } } }),
      ...(query.q && {
        OR: [
          { name: contains(query.q) },
          { description: contains(query.q) },
          { cuisines: { some: { cuisine: { name: contains(query.q) } } } },
          { products: { some: { deletedAt: null, name: contains(query.q) } } },
        ],
      }),
    };

    const rows = await this.prisma.restaurant.findMany({
      where,
      include: restaurantInclude,
      take: MAX_CANDIDATES,
      orderBy: { ratingAvg: 'desc' },
    });

    let items = rows.map((r) =>
      this.summary(r, now, hasLocation ? { lat: query.lat ?? 0, lng: query.lng ?? 0 } : null),
    );
    if (hasLocation)
      items = items.filter((r) => r.distanceKm !== null && r.distanceKm <= query.radiusKm);
    if (query.openNow) items = items.filter((r) => r.isOpen);

    const byDistance = (a: { distanceKm: number | null }, b: { distanceKm: number | null }) =>
      (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity);
    switch (query.sort) {
      case 'distance':
        items.sort(byDistance);
        break;
      case 'rating':
        items.sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount);
        break;
      case 'prepTime':
        items.sort((a, b) => a.prepMinutes - b.prepMinutes);
        break;
      default:
        // Recommended: open first, then rating weighted by confidence, then distance.
        items.sort(
          (a, b) => Number(b.isOpen) - Number(a.isOpen) || score(b) - score(a) || byDistance(a, b),
        );
    }

    const start = (query.page - 1) * query.pageSize;
    return {
      items: items.slice(start, start + query.pageSize),
      page: query.page,
      pageSize: query.pageSize,
      total: items.length,
    };
  }

  async detail(idOrSlug: string, now = new Date()) {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: {
        ...(isUuid(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug }),
        status: 'ACTIVE',
        deletedAt: null,
      },
      include: {
        ...restaurantInclude,
        promotions: {
          where: { isActive: true, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
          select: {
            id: true,
            code: true,
            title: true,
            description: true,
            type: true,
            value: true,
            minSubtotal: true,
            endsAt: true,
          },
        },
      },
    });
    if (!restaurant) throw notFound('Restaurant');
    return {
      ...this.summary(restaurant, now, null),
      phone: restaurant.phone,
      email: restaurant.email,
      currency: restaurant.currency,
      promotions: restaurant.promotions,
      branches: restaurant.branches.map((b) => ({
        id: b.id,
        name: b.name,
        street: b.street,
        city: b.city,
        governorate: b.governorate,
        postalCode: b.postalCode,
        latitude: b.latitude,
        longitude: b.longitude,
        phone: b.phone,
        acceptingOrders: b.acceptingOrders,
        isOpen: b.acceptingOrders && isOpenAt(b.openingHours, now, b.timezone),
        prepMinutes: b.basePrepMinutes,
        openingHours: b.openingHours.map((h) => ({
          dayOfWeek: h.dayOfWeek,
          opensAt: toHHmm(h.opensAt),
          closesAt: toHHmm(h.closesAt),
        })),
      })),
    };
  }

  /** Public menu. With a branch, availability and prices reflect that branch. */
  async menu(restaurantId: string, branchId: string | null) {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: { id: restaurantId, status: 'ACTIVE', deletedAt: null },
      select: { id: true, currency: true },
    });
    if (!restaurant) throw notFound('Restaurant');
    if (branchId) {
      const branch = await this.prisma.restaurantBranch.findFirst({
        where: { id: branchId, restaurantId, deletedAt: null },
        select: { id: true },
      });
      if (!branch) throw notFound('Branch');
    }
    const [categories, products, raw] = await Promise.all([
      this.prisma.category.findMany({
        where: { restaurantId, isActive: true, menu: { isActive: true } },
        orderBy: { position: 'asc' },
      }),
      this.catalog.forBranch(restaurantId, branchId),
      this.prisma.product.findMany({
        where: { restaurantId, deletedAt: null },
        select: {
          id: true,
          description: true,
          imageUrl: true,
          tags: true,
          isFeatured: true,
          position: true,
        },
        orderBy: { position: 'asc' },
      }),
    ]);
    const meta = new Map(raw.map((p) => [p.id, p]));
    return {
      restaurantId,
      branchId,
      currency: restaurant.currency,
      categories: categories
        .map((c) => ({
          id: c.id,
          name: c.name,
          description: c.description,
          products: [...products.values()]
            .filter((p) => p.categoryId === c.id)
            .sort((a, b) => (meta.get(a.id)?.position ?? 0) - (meta.get(b.id)?.position ?? 0))
            .map((p) => ({
              id: p.id,
              name: p.name,
              description: meta.get(p.id)?.description ?? null,
              imageUrl: meta.get(p.id)?.imageUrl ?? null,
              tags: meta.get(p.id)?.tags ?? [],
              isFeatured: meta.get(p.id)?.isFeatured ?? false,
              price: p.price,
              isAvailable: p.isAvailable,
              prepMinutes: p.prepMinutes,
              variants: p.variants.map(({ id, name, priceDelta, isDefault, isAvailable }) => ({
                id,
                name,
                priceDelta,
                isDefault,
                isAvailable,
              })),
              extraGroups: p.extraGroups.map((g) => ({
                id: g.id,
                name: g.name,
                minSelect: g.minSelect,
                maxSelect: g.maxSelect,
                extras: g.extras.map(({ id, name, priceDelta, isAvailable }) => ({
                  id,
                  name,
                  priceDelta,
                  isAvailable,
                })),
              })),
            })),
        }))
        .filter((c) => c.products.length > 0),
    };
  }

  private summary(
    r: RestaurantWithBranches,
    now: Date,
    origin: { lat: number; lng: number } | null,
  ) {
    const branches = r.branches.map((b) => ({
      b,
      open: b.acceptingOrders && isOpenAt(b.openingHours, now, b.timezone),
      distance: origin ? distanceKm(origin.lat, origin.lng, b.latitude, b.longitude) : null,
    }));
    const nearest = [...branches].sort((x, y) => (x.distance ?? 0) - (y.distance ?? 0))[0];
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      logoUrl: r.logoUrl,
      coverUrl: r.coverUrl,
      ratingAvg: Math.round(r.ratingAvg * 10) / 10,
      ratingCount: r.ratingCount,
      cuisines: r.cuisines.map((c) => ({
        slug: c.cuisine.slug,
        name: c.cuisine.name,
        icon: c.cuisine.icon,
      })),
      isOpen: branches.some((x) => x.open),
      distanceKm:
        nearest?.distance === null || nearest === undefined
          ? null
          : Math.round(nearest.distance * 10) / 10,
      prepMinutes: Math.min(...r.branches.map((b) => b.basePrepMinutes), 60),
      branchCount: r.branches.length,
      nearestBranch: nearest
        ? { id: nearest.b.id, name: nearest.b.name, city: nearest.b.city }
        : null,
    };
  }
}

/** Bayesian-style rating: few reviews pull towards a neutral 3.5. */
const score = (r: { ratingAvg: number; ratingCount: number }) =>
  (r.ratingAvg * r.ratingCount + 3.5 * 5) / (r.ratingCount + 5);
