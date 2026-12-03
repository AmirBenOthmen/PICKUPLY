import { KpiCard } from '@/components/app/kpi-card';
import { PageHeader } from '@/components/app/page-header';
import { EmptyState, ErrorState, PageSkeleton } from '@/components/app/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { dateTime, money } from '@/lib/format';
import { api, ApiError } from '@pickuply/api-client';
import type { Page } from '@pickuply/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

interface Stats {
  users: number;
  activeRestaurants: number;
  pendingRestaurants: number;
  ordersLast30Days: number;
  completedRevenueLast30Days: number;
}
interface AdminRestaurant {
  id: string;
  name: string;
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
  branches: number;
  orders: number;
  plan: { code: string; name: string } | null;
  owner: { email: string; firstName: string; lastName: string } | null;
}
interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  platformRole: string;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
  lastLoginAt: string | null;
}
interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
  actor: { email: string } | null;
}

const onError = (t: (k: 'common.error') => string) => (e: unknown) =>
  toast.error(e instanceof ApiError ? e.message : t('common.error'));

export function PlatformOverview() {
  const { t } = useTranslation();
  const stats = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => api<Stats>('/admin/stats'),
  });
  if (stats.isPending) return <PageSkeleton />;
  if (stats.isError)
    return (
      <ErrorState
        onRetry={() => {
          void stats.refetch();
        }}
      />
    );
  return (
    <>
      <PageHeader title={t('platform.title')} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label={t('platform.users')} value={String(stats.data.users)} />
        <KpiCard
          label={t('platform.activeRestaurants')}
          value={String(stats.data.activeRestaurants)}
        />
        <KpiCard label={t('platform.pending')} value={String(stats.data.pendingRestaurants)} />
        <KpiCard label={t('platform.orders30')} value={String(stats.data.ordersLast30Days)} />
        <KpiCard
          label={t('platform.revenue30')}
          value={money(stats.data.completedRevenueLast30Days)}
        />
      </div>
    </>
  );
}

export function PlatformRestaurants() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [status, setStatus] = useState('all');
  const list = useQuery({
    queryKey: ['admin', 'restaurants', status],
    queryFn: () =>
      api<Page<AdminRestaurant>>('/admin/restaurants', {
        query: { pageSize: 100, ...(status !== 'all' && { status }) },
      }),
  });
  const plans = useQuery({
    queryKey: ['admin', 'plans'],
    queryFn: () => api<{ code: string; name: string }[]>('/admin/plans'),
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] });
  const setStatusM = useMutation({
    mutationFn: ({ id, to }: { id: string; to: string }) =>
      api(`/admin/restaurants/${id}/status`, { method: 'PATCH', body: { status: to } }),
    onSuccess: () => {
      void refresh();
      toast.success(t('common.saved'));
    },
    onError: onError(t),
  });
  const setPlan = useMutation({
    mutationFn: ({ id, planCode }: { id: string; planCode: string }) =>
      api(`/admin/restaurants/${id}/plan`, { method: 'PATCH', body: { planCode } }),
    onSuccess: () => {
      void refresh();
      toast.success(t('common.saved'));
    },
    onError: onError(t),
  });
  return (
    <>
      <PageHeader
        title={t('nav.restaurants')}
        actions={
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-44" aria-label={t('platform.status')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {['all', 'PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED'].map((s) => (
                <SelectItem key={s} value={s}>
                  {s === 'all' ? t('common.all') : t(`status.${s as 'ACTIVE'}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      {list.isPending ? (
        <PageSkeleton />
      ) : list.isError ? (
        <ErrorState
          onRetry={() => {
            void list.refetch();
          }}
        />
      ) : list.data.items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('restaurant.name')}</TableHead>
                <TableHead>{t('platform.owner')}</TableHead>
                <TableHead>{t('platform.status')}</TableHead>
                <TableHead>{t('platform.plan')}</TableHead>
                <TableHead className="text-end">{t('overview.orders')}</TableHead>
                <TableHead className="text-end">{t('platform.action')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.data.items.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">
                    {r.name}
                    <p className="text-xs text-muted-foreground">{dateTime(r.createdAt)}</p>
                  </TableCell>
                  <TableCell className="text-sm">
                    {r.owner ? `${r.owner.firstName} ${r.owner.lastName}` : '—'}
                    <p className="text-xs text-muted-foreground">{r.owner?.email}</p>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        r.status === 'ACTIVE'
                          ? 'default'
                          : r.status === 'SUSPENDED'
                            ? 'destructive'
                            : 'secondary'
                      }
                    >
                      {t(`status.${r.status}`)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Select
                      value={r.plan?.code ?? ''}
                      onValueChange={(planCode) => {
                        setPlan.mutate({ id: r.id, planCode });
                      }}
                    >
                      <SelectTrigger className="h-8 w-32" aria-label={t('platform.plan')}>
                        <SelectValue placeholder="—" />
                      </SelectTrigger>
                      <SelectContent>
                        {plans.data?.map((p) => (
                          <SelectItem key={p.code} value={p.code}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-end tabular-nums">{r.orders}</TableCell>
                  <TableCell className="text-end">
                    {r.status === 'ACTIVE' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setStatusM.mutate({ id: r.id, to: 'SUSPENDED' });
                        }}
                      >
                        {t('platform.suspend')}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => {
                          setStatusM.mutate({ id: r.id, to: 'ACTIVE' });
                        }}
                      >
                        {r.status === 'PENDING_APPROVAL'
                          ? t('platform.approve')
                          : t('platform.reactivate')}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}

export function PlatformUsers() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const list = useQuery({
    queryKey: ['admin', 'users', q],
    queryFn: () =>
      api<Page<AdminUser>>('/admin/users', { query: { pageSize: 100, q: q.trim() || undefined } }),
  });
  const toggle = useMutation({
    mutationFn: (u: AdminUser) =>
      api(`/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: { status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast.success(t('common.saved'));
    },
    onError: onError(t),
  });
  return (
    <>
      <PageHeader
        title={t('nav.users')}
        actions={
          <Input
            className="w-64"
            placeholder={t('common.search')}
            aria-label={t('common.search')}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
            }}
          />
        }
      />
      {list.isPending ? (
        <PageSkeleton />
      ) : list.isError ? (
        <ErrorState
          onRetry={() => {
            void list.refetch();
          }}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('team.name')}</TableHead>
                <TableHead>{t('team.email')}</TableHead>
                <TableHead>{t('platform.lastLogin')}</TableHead>
                <TableHead>{t('platform.status')}</TableHead>
                <TableHead className="text-end">{t('platform.action')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.data.items.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">
                    {u.firstName} {u.lastName}
                    {u.platformRole === 'SUPER_ADMIN' ? (
                      <Badge className="ms-2" variant="secondary">
                        admin
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{u.email}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {u.lastLoginAt ? dateTime(u.lastLoginAt) : '—'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={u.status === 'ACTIVE' ? 'default' : 'destructive'}>
                      {t(`status.${u.status}`)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-end">
                    {u.platformRole === 'SUPER_ADMIN' ? null : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          toggle.mutate(u);
                        }}
                      >
                        {u.status === 'ACTIVE' ? t('platform.suspend') : t('platform.reactivate')}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}

export function PlatformAudit() {
  const { t } = useTranslation();
  const list = useQuery({
    queryKey: ['admin', 'audit'],
    queryFn: () => api<Page<AuditEntry>>('/admin/audit-logs', { query: { pageSize: 100 } }),
  });
  return (
    <>
      <PageHeader title={t('nav.audit')} />
      {list.isPending ? (
        <PageSkeleton />
      ) : list.isError ? (
        <ErrorState
          onRetry={() => {
            void list.refetch();
          }}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('platform.date')}</TableHead>
                <TableHead>{t('platform.action')}</TableHead>
                <TableHead>{t('platform.entity')}</TableHead>
                <TableHead>{t('platform.actor')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.data.items.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {dateTime(a.createdAt)}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{a.action}</TableCell>
                  <TableCell className="text-sm">{a.entityType}</TableCell>
                  <TableCell className="text-sm">{a.actor?.email ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
