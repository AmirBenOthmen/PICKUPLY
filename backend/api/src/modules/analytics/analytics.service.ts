import { Injectable } from '@nestjs/common';
import type { AnalyticsQuery } from '@pickuply/validation';
import { AccessService } from '../../common/auth/access.service.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { Permission } from '../../common/auth/permissions.js';
import { forbidden } from '../../common/http/app-error.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

interface Kpis {
  orders: number;
  completed: number;
  cancelled: number;
  revenue: number;
  avgOrderValue: number;
  avgPrepMinutes: number | null;
  cancellationRate: number;
  uniqueCustomers: number;
}

const DAY = 86_400_000;

/**
 * Restaurant analytics. Revenue counts COMPLETED orders only. Dates are interpreted in the
 * restaurant's time zone; every query is restricted to the branches the caller may see.
 */
@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async restaurant(user: AuthUser, restaurantId: string, q: AnalyticsQuery) {
    const access = await this.access.forRestaurant(user, restaurantId, Permission.ANALYTICS_VIEW);
    if (q.branchId && access.branchIds !== null && !access.branchIds.includes(q.branchId))
      throw forbidden();
    const branches = await this.prisma.restaurantBranch.findMany({
      where: {
        restaurantId,
        deletedAt: null,
        ...(access.branchIds !== null && { id: { in: access.branchIds } }),
      },
      select: { id: true, name: true, timezone: true },
    });
    const branchIds = q.branchId ? [q.branchId] : branches.map((b) => b.id);
    const tz = branches[0]?.timezone ?? 'Africa/Tunis';
    const days = Math.round((Date.parse(q.to) - Date.parse(q.from)) / DAY) + 1;
    const prevTo = new Date(Date.parse(q.from) - DAY).toISOString().slice(0, 10);
    const prevFrom = new Date(Date.parse(q.from) - days * DAY).toISOString().slice(0, 10);

    if (branchIds.length === 0) return this.empty(q, prevFrom, prevTo);
    const scope = Prisma.sql`o."restaurantId" = ${restaurantId}::uuid AND o."branchId" IN (${Prisma.join(branchIds.map((id) => Prisma.sql`${id}::uuid`))})`;
    const inRange = (from: string, to: string) =>
      Prisma.sql`(o."createdAt" AT TIME ZONE ${tz})::date BETWEEN ${from}::date AND ${to}::date`;

    const [current, previous, daily, topProducts, branchRows, hourly] = await Promise.all([
      this.kpis(scope, inRange(q.from, q.to)),
      this.kpis(scope, inRange(prevFrom, prevTo)),
      this.prisma.$queryRaw<
        {
          date: string;
          orders: bigint;
          completed: bigint;
          cancelled: bigint;
          revenue: bigint | null;
          avg_prep: number | null;
        }[]
      >`
        SELECT to_char((o."createdAt" AT TIME ZONE ${tz})::date, 'YYYY-MM-DD') AS date,
               COUNT(*) AS orders,
               COUNT(*) FILTER (WHERE o.status = 'COMPLETED') AS completed,
               COUNT(*) FILTER (WHERE o.status = 'CANCELLED') AS cancelled,
               SUM(o.total) FILTER (WHERE o.status = 'COMPLETED') AS revenue,
               AVG(EXTRACT(EPOCH FROM (o."readyAt" - o."confirmedAt")) / 60)::float8 AS avg_prep
        FROM "Order" o WHERE ${scope} AND ${inRange(q.from, q.to)}
        GROUP BY 1 ORDER BY 1`,
      this.prisma.$queryRaw<
        { product_id: string; name: string; quantity: bigint; revenue: bigint }[]
      >`
        SELECT i."productId" AS product_id, MAX(i."productName") AS name, SUM(i.quantity) AS quantity, SUM(i."lineTotal") AS revenue
        FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
        WHERE ${scope} AND ${inRange(q.from, q.to)} AND o.status = 'COMPLETED'
        GROUP BY i."productId" ORDER BY quantity DESC LIMIT 10`,
      this.prisma.$queryRaw<
        {
          branch_id: string;
          orders: bigint;
          revenue: bigint | null;
          avg_prep: number | null;
          cancelled: bigint;
        }[]
      >`
        SELECT o."branchId" AS branch_id, COUNT(*) AS orders,
               SUM(o.total) FILTER (WHERE o.status = 'COMPLETED') AS revenue,
               COUNT(*) FILTER (WHERE o.status = 'CANCELLED') AS cancelled,
               AVG(EXTRACT(EPOCH FROM (o."readyAt" - o."confirmedAt")) / 60)::float8 AS avg_prep
        FROM "Order" o WHERE ${scope} AND ${inRange(q.from, q.to)}
        GROUP BY 1`,
      this.prisma.$queryRaw<{ hour: number; orders: bigint }[]>`
        SELECT EXTRACT(HOUR FROM (o."createdAt" AT TIME ZONE ${tz}))::int AS hour, COUNT(*) AS orders
        FROM "Order" o WHERE ${scope} AND ${inRange(q.from, q.to)}
        GROUP BY 1 ORDER BY 1`,
    ]);

    // Fill missing days so charts have a continuous axis.
    const byDate = new Map(daily.map((d) => [d.date, d]));
    const series = Array.from({ length: days }, (_, i) => {
      const date = new Date(Date.parse(q.from) + i * DAY).toISOString().slice(0, 10);
      const d = byDate.get(date);
      return {
        date,
        orders: Number(d?.orders ?? 0),
        completed: Number(d?.completed ?? 0),
        cancelled: Number(d?.cancelled ?? 0),
        revenue: Number(d?.revenue ?? 0),
        avgPrepMinutes:
          d?.avg_prep === null || d?.avg_prep === undefined ? null : round1(d.avg_prep),
      };
    });
    const names = new Map(branches.map((b) => [b.id, b.name]));
    return {
      range: { from: q.from, to: q.to, previousFrom: prevFrom, previousTo: prevTo, timezone: tz },
      kpis: current,
      previous,
      daily: series,
      topProducts: topProducts.map((p) => ({
        productId: p.product_id,
        name: p.name,
        quantity: Number(p.quantity),
        revenue: Number(p.revenue),
      })),
      branches: branchRows
        .map((b) => ({
          branchId: b.branch_id,
          name: names.get(b.branch_id) ?? '—',
          orders: Number(b.orders),
          revenue: Number(b.revenue ?? 0),
          cancelled: Number(b.cancelled),
          avgPrepMinutes: b.avg_prep === null ? null : round1(b.avg_prep),
        }))
        .sort((a, b) => b.revenue - a.revenue),
      hourly: Array.from({ length: 24 }, (_, h) => ({
        hour: h,
        orders: Number(hourly.find((x) => x.hour === h)?.orders ?? 0),
      })),
    };
  }

  private async kpis(scope: Prisma.Sql, range: Prisma.Sql): Promise<Kpis> {
    const [row] = await this.prisma.$queryRaw<
      {
        orders: bigint;
        completed: bigint;
        cancelled: bigint;
        revenue: bigint | null;
        avg_prep: number | null;
        customers: bigint;
      }[]
    >`
      SELECT COUNT(*) AS orders,
             COUNT(*) FILTER (WHERE o.status = 'COMPLETED') AS completed,
             COUNT(*) FILTER (WHERE o.status = 'CANCELLED') AS cancelled,
             SUM(o.total) FILTER (WHERE o.status = 'COMPLETED') AS revenue,
             AVG(EXTRACT(EPOCH FROM (o."readyAt" - o."confirmedAt")) / 60)::float8 AS avg_prep,
             COUNT(DISTINCT o."customerId") AS customers
      FROM "Order" o WHERE ${scope} AND ${range}`;
    const orders = Number(row?.orders ?? 0);
    const completed = Number(row?.completed ?? 0);
    const cancelled = Number(row?.cancelled ?? 0);
    const revenue = Number(row?.revenue ?? 0);
    return {
      orders,
      completed,
      cancelled,
      revenue,
      avgOrderValue: completed > 0 ? Math.round(revenue / completed) : 0,
      avgPrepMinutes:
        row?.avg_prep === null || row?.avg_prep === undefined ? null : round1(row.avg_prep),
      cancellationRate: orders > 0 ? round1((cancelled / orders) * 100) : 0,
      uniqueCustomers: Number(row?.customers ?? 0),
    };
  }

  private empty(q: AnalyticsQuery, previousFrom: string, previousTo: string) {
    const zero: Kpis = {
      orders: 0,
      completed: 0,
      cancelled: 0,
      revenue: 0,
      avgOrderValue: 0,
      avgPrepMinutes: null,
      cancellationRate: 0,
      uniqueCustomers: 0,
    };
    return {
      range: { from: q.from, to: q.to, previousFrom, previousTo, timezone: 'Africa/Tunis' },
      kpis: zero,
      previous: zero,
      daily: [],
      topProducts: [],
      branches: [],
      hourly: [],
    };
  }
}

const round1 = (n: number) => Math.round(n * 10) / 10;
