import { PageHeader } from '@/components/app/page-header';
import { EmptyState, ErrorState } from '@/components/app/states';
import { StatusBadge } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { dateTime, money } from '@/lib/format';
import { useLiveBranches, useRestaurant, useRestaurantOrders } from '@/lib/queries';
import { api } from '@pickuply/api-client';
import {
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  type OrderStatus,
  type OrderView,
} from '@pickuply/shared-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { toast } from 'sonner';
import { apiErrorMessage } from '@/lib/errors';

function OrderDialog({ order, onClose }: { order: OrderView; onClose: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const move = useMutation({
    mutationFn: (to: OrderStatus) =>
      api<OrderView>(`/staff/orders/${order.id}/transitions`, {
        method: 'POST',
        body: {
          to,
          expectedVersion: order.version,
          ...(to === 'CANCELLED' && reason.trim() ? { reason: reason.trim() } : {}),
        },
      }),
    onSuccess: () => {
      toast.success(t('common.saved'));
      void qc.invalidateQueries({ queryKey: ['orders'] });
      onClose();
    },
    onError: (e) => toast.error(apiErrorMessage(e)),
  });
  const next = ORDER_TRANSITIONS[order.status].find((s) => s !== 'CANCELLED');
  const canCancel = ORDER_TRANSITIONS[order.status].includes('CANCELLED');
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {t('orders.detail', { number: order.number })} <StatusBadge status={order.status} />
          </DialogTitle>
          <DialogDescription>
            {order.branch.name} · {dateTime(order.createdAt)}
            {order.customer ? ` · ${order.customer.firstName} ${order.customer.lastInitial}.` : ''}
          </DialogDescription>
        </DialogHeader>
        <section className="space-y-2">
          <h3 className="text-sm font-bold">{t('orders.items')}</h3>
          <ul className="divide-y rounded-lg border">
            {order.items.map((i) => (
              <li key={i.id} className="flex gap-3 p-3 text-sm">
                <span className="font-bold text-primary-text">{i.quantity}×</span>
                <div className="flex-1">
                  <p className="font-medium">
                    {i.productName}
                    {i.variantName ? ` · ${i.variantName}` : ''}
                  </p>
                  {i.extras.length > 0 ? (
                    <p className="text-muted-foreground">
                      + {i.extras.map((e) => e.name).join(', ')}
                    </p>
                  ) : null}
                  {i.notes ? <p className="text-warning">“{i.notes}”</p> : null}
                </div>
                <span className="tabular-nums">{money(i.lineTotal, order.currency)}</span>
              </li>
            ))}
            <li className="flex justify-between p-3 font-bold">
              <span>{t('orders.total')}</span>
              <span className="tabular-nums">{money(order.total, order.currency)}</span>
            </li>
          </ul>
          {order.notes ? (
            <p className="rounded-md bg-warning-soft p-3 text-sm text-warning">
              {t('orders.notes')} : {order.notes}
            </p>
          ) : null}
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-bold">{t('orders.history')}</h3>
          <ol className="space-y-1 text-sm">
            {order.statusHistory.map((h) => (
              <li key={`${h.to}-${h.at}`} className="flex justify-between gap-3">
                <span>
                  {t(`status.${h.to}`)}
                  {h.reason ? ` — ${h.reason}` : ''}
                </span>
                <span className="text-muted-foreground">{dateTime(h.at)}</span>
              </li>
            ))}
          </ol>
        </section>
        {next || canCancel ? (
          <div className="space-y-3 border-t pt-4">
            {canCancel ? (
              <Textarea
                placeholder={t('orders.cancelReason')}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                }}
                rows={2}
                maxLength={300}
              />
            ) : null}
            <div className="flex flex-wrap justify-end gap-2">
              {canCancel ? (
                <Button
                  variant="outline"
                  className="text-destructive"
                  disabled={move.isPending}
                  onClick={() => {
                    move.mutate('CANCELLED');
                  }}
                >
                  {t('orders.cancelOrder')}
                </Button>
              ) : null}
              {next ? (
                <Button
                  disabled={move.isPending}
                  onClick={() => {
                    move.mutate(next);
                  }}
                >
                  {t('orders.advance', { status: t(`status.${next}`) })}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export default function Orders() {
  const { rid = '' } = useParams();
  const { t } = useTranslation();
  const restaurant = useRestaurant(rid);
  const [status, setStatus] = useState('all');
  const [branchId, setBranchId] = useState('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<OrderView | null>(null);
  const orders = useRestaurantOrders(rid, {
    page,
    ...(status !== 'all' && { status }),
    ...(branchId !== 'all' && { branchId }),
    ...(q.trim() && { q: q.trim() }),
  });
  useLiveBranches(restaurant.data?.branches.map((b) => b.id) ?? []);
  const pages = Math.max(1, Math.ceil((orders.data?.total ?? 0) / 25));

  return (
    <>
      <PageHeader title={t('orders.title')} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input
          className="w-40"
          placeholder={t('orders.searchNumber')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          aria-label={t('orders.searchNumber')}
        />
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48" aria-label={t('orders.status')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('orders.all')}</SelectItem>
            {ORDER_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`status.${s}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(restaurant.data?.branches.length ?? 0) > 1 ? (
          <Select
            value={branchId}
            onValueChange={(v) => {
              setBranchId(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-52" aria-label={t('orders.branch')}>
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
        ) : null}
      </div>
      {orders.isError ? (
        <ErrorState
          onRetry={() => {
            void orders.refetch();
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('orders.number')}</TableHead>
                <TableHead>{t('orders.status')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('orders.branch')}</TableHead>
                <TableHead className="hidden sm:table-cell">{t('orders.customer')}</TableHead>
                <TableHead className="hidden lg:table-cell">{t('orders.placed')}</TableHead>
                <TableHead className="text-end">{t('orders.total')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.isPending
                ? [0, 1, 2, 3, 4].map((i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6}>
                        <Skeleton className="h-6" />
                      </TableCell>
                    </TableRow>
                  ))
                : orders.data.items.map((o) => (
                    <TableRow
                      key={o.id}
                      className="cursor-pointer"
                      tabIndex={0}
                      onClick={() => {
                        setOpen(o);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setOpen(o);
                      }}
                    >
                      <TableCell className="font-display font-bold tabular-nums">
                        #{o.number}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={o.status} />
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{o.branch.name}</TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {o.customer ? `${o.customer.firstName} ${o.customer.lastInitial}.` : '—'}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">
                        {dateTime(o.createdAt)}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {money(o.total, o.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
          {orders.data?.items.length === 0 ? (
            <div className="p-4">
              <EmptyState />
            </div>
          ) : null}
          <div className="flex items-center justify-between border-t p-3 text-sm">
            <span className="text-muted-foreground">{t('common.page', { page, pages })}</span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => {
                  setPage(page - 1);
                }}
              >
                {t('common.previous')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pages}
                onClick={() => {
                  setPage(page + 1);
                }}
              >
                {t('common.next')}
              </Button>
            </div>
          </div>
        </div>
      )}
      {open ? (
        <OrderDialog
          order={open}
          onClose={() => {
            setOpen(null);
          }}
        />
      ) : null}
    </>
  );
}
