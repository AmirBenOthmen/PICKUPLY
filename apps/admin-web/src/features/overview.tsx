import { KpiCard } from '@/components/app/kpi-card';
import { PageHeader } from '@/components/app/page-header';
import { ErrorState, PageSkeleton } from '@/components/app/states';
import { StatusBadge } from '@/components/app/status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { daysAgo, money, shortDate, dateTime, chartsAnimate } from '@/lib/format';
import { useAnalytics, useLiveBranches, useRestaurant, useRestaurantOrders } from '@/lib/queries';
import { Hourglass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const axis = {
  stroke: 'var(--muted-foreground)',
  fontSize: 12,
  tickLine: false,
  axisLine: false,
} as const;
const tooltipStyle = {
  background: 'var(--popover)',
  border: '1px solid var(--border)',
  borderRadius: 12,
  color: 'var(--popover-foreground)',
};

export default function Overview() {
  const { rid = '' } = useParams();
  const { t } = useTranslation();
  const restaurant = useRestaurant(rid);
  const from = daysAgo(29);
  const to = daysAgo(0);
  const analytics = useAnalytics(rid, from, to);
  const recent = useRestaurantOrders(rid, { page: 1 });
  const live = useLiveBranches(restaurant.data?.branches.map((b) => b.id) ?? []);

  if (analytics.isPending || restaurant.isPending) return <PageSkeleton />;
  if (analytics.isError || restaurant.isError)
    return (
      <ErrorState
        onRetry={() => {
          void analytics.refetch();
          void restaurant.refetch();
        }}
      />
    );
  const { kpis, previous, daily, topProducts } = analytics.data;
  const currency = restaurant.data.currency;
  const chartData = daily.map((d) => ({
    ...d,
    label: shortDate(d.date),
    revenueDt: d.revenue / 1000,
  }));

  return (
    <>
      <PageHeader
        title={restaurant.data.name}
        description={`${t('overview.title')} · ${t('overview.range')}`}
        actions={
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${live === 'live' ? 'bg-success-soft text-success' : 'bg-muted text-muted-foreground'}`}
          >
            <span
              className={`size-2 rounded-full ${live === 'live' ? 'bg-success animate-pulse' : 'bg-muted-foreground'}`}
            />
            {live === 'live' ? t('common.live') : t('common.offline')}
          </span>
        }
      />
      {restaurant.data.status === 'PENDING_APPROVAL' ? (
        <div
          role="status"
          className="mb-6 flex items-center gap-3 rounded-xl bg-warning-soft p-4 text-warning"
        >
          <Hourglass className="size-5" aria-hidden />
          <p className="font-medium">{t('overview.pendingNotice')}</p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={t('overview.revenue')}
          value={money(kpis.revenue, currency)}
          current={kpis.revenue}
          previous={previous.revenue}
        />
        <KpiCard
          label={t('overview.orders')}
          value={String(kpis.orders)}
          current={kpis.orders}
          previous={previous.orders}
        />
        <KpiCard
          label={t('overview.aov')}
          value={money(kpis.avgOrderValue, currency)}
          current={kpis.avgOrderValue}
          previous={previous.avgOrderValue}
        />
        <KpiCard
          label={t('overview.prep')}
          value={
            kpis.avgPrepMinutes === null
              ? '—'
              : t('overview.minutes', { value: kpis.avgPrepMinutes })
          }
          current={kpis.avgPrepMinutes}
          previous={previous.avgPrepMinutes}
          higherIsBetter={false}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>{t('overview.revenueTrend')}</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ left: 0, right: 8 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" {...axis} minTickGap={24} />
                <YAxis {...axis} width={48} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [money(Number(v) * 1000, currency), t('overview.revenue')]}
                />
                <Area
                  isAnimationActive={chartsAnimate()}
                  type="monotone"
                  dataKey="revenueDt"
                  stroke="var(--chart-1)"
                  strokeWidth={2.5}
                  fill="url(#rev)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('overview.topProducts')}</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3">
              {topProducts.slice(0, 6).map((p, i) => (
                <li key={p.productId} className="flex items-center gap-3">
                  <span className="flex size-7 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-text">
                    {i + 1}
                  </span>
                  <span className="flex-1 truncate font-medium">{p.name}</span>
                  <span className="text-sm tabular-nums text-muted-foreground">× {p.quantity}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>{t('overview.ordersByDay')}</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" {...axis} minTickGap={24} />
                <YAxis {...axis} width={32} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--muted)' }} />
                <Bar
                  isAnimationActive={chartsAnimate()}
                  dataKey="completed"
                  name={t('overview.completed')}
                  stackId="a"
                  fill="var(--chart-3)"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  isAnimationActive={chartsAnimate()}
                  dataKey="cancelled"
                  name={t('overview.cancelled')}
                  stackId="a"
                  fill="var(--destructive)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle>{t('overview.recentOrders')}</CardTitle>
              <Link to="orders" className="text-sm font-semibold text-primary-text hover:underline">
                {t('nav.orders')} →
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {(recent.data?.items ?? []).slice(0, 6).map((o) => (
                <li key={o.id} className="flex items-center gap-3 py-2.5">
                  <span className="font-display font-bold tabular-nums">#{o.number}</span>
                  <span className="flex-1 truncate text-sm text-muted-foreground">
                    {dateTime(o.createdAt)}
                  </span>
                  <StatusBadge status={o.status} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
