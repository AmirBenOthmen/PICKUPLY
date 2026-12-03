import { KpiCard } from '@/components/app/kpi-card';
import { PageHeader } from '@/components/app/page-header';
import { ErrorState, PageSkeleton } from '@/components/app/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { daysAgo, money, shortDate, chartsAnimate } from '@/lib/format';
import { type Analytics as Data, useAnalytics, useRestaurant } from '@/lib/queries';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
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
};

function exportCsv(data: Data, name: string) {
  const rows = [
    ['date', 'orders', 'completed', 'cancelled', 'revenue_tnd', 'avg_prep_min'],
    ...data.daily.map((d) => [
      d.date,
      d.orders,
      d.completed,
      d.cancelled,
      (d.revenue / 1000).toFixed(3),
      d.avgPrepMinutes ?? '',
    ]),
  ];
  const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}-${data.range.from}-${data.range.to}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Analytics() {
  const { rid = '' } = useParams();
  const { t } = useTranslation();
  const restaurant = useRestaurant(rid);
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(daysAgo(0));
  const [branchId, setBranchId] = useState('all');
  const data = useAnalytics(rid, from, to, branchId === 'all' ? undefined : branchId);
  const currency = restaurant.data?.currency ?? 'TND';

  return (
    <>
      <PageHeader
        title={t('analytics.title')}
        actions={
          data.data ? (
            <Button
              variant="outline"
              onClick={() => {
                exportCsv(data.data, restaurant.data?.slug ?? 'pickuply');
              }}
            >
              <Download className="size-4" />
              {t('analytics.export')}
            </Button>
          ) : null
        }
      />
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="from">{t('analytics.from')}</Label>
          <Input
            id="from"
            type="date"
            value={from}
            max={to}
            onChange={(e) => {
              setFrom(e.target.value);
            }}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="to">{t('analytics.to')}</Label>
          <Input
            id="to"
            type="date"
            value={to}
            min={from}
            max={daysAgo(0)}
            onChange={(e) => {
              setTo(e.target.value);
            }}
          />
        </div>
        {(restaurant.data?.branches.length ?? 0) > 1 ? (
          <div className="space-y-1">
            <Label>{t('analytics.branch')}</Label>
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger className="w-52" aria-label={t('analytics.branch')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('orders.allBranches')}</SelectItem>
                {restaurant.data?.branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>
      {data.isPending ? (
        <PageSkeleton />
      ) : data.isError ? (
        <ErrorState
          onRetry={() => {
            void data.refetch();
          }}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label={t('overview.revenue')}
              value={money(data.data.kpis.revenue, currency)}
              current={data.data.kpis.revenue}
              previous={data.data.previous.revenue}
            />
            <KpiCard
              label={t('overview.completed')}
              value={String(data.data.kpis.completed)}
              current={data.data.kpis.completed}
              previous={data.data.previous.completed}
            />
            <KpiCard
              label={t('overview.cancellationRate')}
              value={`${data.data.kpis.cancellationRate} %`}
              current={data.data.kpis.cancellationRate}
              previous={data.data.previous.cancellationRate}
              higherIsBetter={false}
            />
            <KpiCard
              label={t('overview.customers')}
              value={String(data.data.kpis.uniqueCustomers)}
              current={data.data.kpis.uniqueCustomers}
              previous={data.data.previous.uniqueCustomers}
            />
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t('overview.prep')}</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={data.data.daily.map((d) => ({ ...d, label: shortDate(d.date) }))}
                  >
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="label" {...axis} minTickGap={24} />
                    <YAxis {...axis} width={32} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line
                      isAnimationActive={chartsAnimate()}
                      type="monotone"
                      dataKey="avgPrepMinutes"
                      name={t('overview.prep')}
                      stroke="var(--chart-2)"
                      strokeWidth={2.5}
                      dot={false}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t('overview.peakHours')}</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.data.hourly}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="hour"
                      {...axis}
                      tickFormatter={(h: number) => `${h}h`}
                      interval={2}
                    />
                    <YAxis {...axis} width={32} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--muted)' }} />
                    <Bar
                      isAnimationActive={chartsAnimate()}
                      dataKey="orders"
                      name={t('overview.orders')}
                      fill="var(--chart-1)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t('overview.branches')}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('orders.branch')}</TableHead>
                    <TableHead className="text-end">{t('overview.orders')}</TableHead>
                    <TableHead className="text-end">{t('overview.cancelled')}</TableHead>
                    <TableHead className="text-end">{t('overview.prep')}</TableHead>
                    <TableHead className="text-end">{t('overview.revenue')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.data.branches.map((b) => (
                    <TableRow key={b.branchId}>
                      <TableCell className="font-medium">{b.name}</TableCell>
                      <TableCell className="text-end tabular-nums">{b.orders}</TableCell>
                      <TableCell className="text-end tabular-nums">{b.cancelled}</TableCell>
                      <TableCell className="text-end tabular-nums">
                        {b.avgPrepMinutes === null
                          ? '—'
                          : t('overview.minutes', { value: b.avgPrepMinutes })}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {money(b.revenue, currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
}
