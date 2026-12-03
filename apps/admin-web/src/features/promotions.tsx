import { PageHeader } from '@/components/app/page-header';
import { EmptyState, ErrorState, PageSkeleton } from '@/components/app/states';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { fromMinor, money, toMinor } from '@/lib/format';
import { keys } from '@/lib/queries';
import { api } from '@pickuply/api-client';
import { promotionSchema } from '@pickuply/validation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { toast } from 'sonner';
import { apiErrorMessage } from '@/lib/errors';

interface Promotion {
  id: string;
  code: string;
  title: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  minSubtotal: number;
  maxDiscount: number | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  usedCount: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

interface PromoForm {
  code: string;
  title: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  minSubtotal: number;
  maxDiscount: string;
  usageLimit: string;
  perCustomerLimit: string;
  isActive: boolean;
  endsAt: string;
}

function PromoDialog({
  rid,
  promo,
  onClose,
}: {
  rid: string;
  promo: Promotion | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { register, handleSubmit, watch, setValue, formState } = useForm<PromoForm>({
    defaultValues: {
      code: promo?.code ?? '',
      title: promo?.title ?? '',
      type: promo?.type ?? 'PERCENT',
      value: promo ? (promo.type === 'FIXED' ? fromMinor(promo.value) : promo.value) : 10,
      minSubtotal: promo ? fromMinor(promo.minSubtotal) : 0,
      maxDiscount: promo?.maxDiscount ? String(fromMinor(promo.maxDiscount)) : '',
      usageLimit: promo?.usageLimit ? String(promo.usageLimit) : '',
      perCustomerLimit: promo?.perCustomerLimit ? String(promo.perCustomerLimit) : '',
      isActive: promo?.isActive ?? true,
      endsAt: promo?.endsAt?.slice(0, 10) ?? '',
    },
  });
  const type = watch('type');
  const save = handleSubmit(async (v) => {
    const parsed = promotionSchema.safeParse({
      code: v.code,
      title: v.title,
      type: v.type,
      value: v.type === 'FIXED' ? toMinor(v.value) : v.value,
      minSubtotal: toMinor(v.minSubtotal || 0),
      maxDiscount: v.maxDiscount ? toMinor(Number(v.maxDiscount)) : null,
      usageLimit: v.usageLimit ? Number(v.usageLimit) : null,
      perCustomerLimit: v.perCustomerLimit ? Number(v.perCustomerLimit) : null,
      isActive: v.isActive,
      endsAt: v.endsAt ? new Date(`${v.endsAt}T23:59:59`).toISOString() : null,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues.map((i) => i.message).join('\n'));
      return;
    }
    try {
      await api(
        promo ? `/manage/promotions/${promo.id}` : `/manage/restaurants/${rid}/promotions`,
        { method: promo ? 'PATCH' : 'POST', body: parsed.data },
      );
      toast.success(t('common.saved'));
      await qc.invalidateQueries({ queryKey: keys.promotions(rid) });
      onClose();
    } catch (e) {
      toast.error(apiErrorMessage(e));
    }
  });
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{promo ? t('common.edit') : t('promotions.new')}</DialogTitle>
        </DialogHeader>
        <form
          id="promo-form"
          className="grid grid-cols-2 gap-4"
          onSubmit={(e) => {
            void save(e);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="pr-code">{t('promotions.code')}</Label>
            <Input
              id="pr-code"
              className="uppercase"
              required
              {...register('code', { required: true })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t('promotions.type')}</Label>
            <Select
              value={type}
              onValueChange={(v) => {
                setValue('type', v as 'PERCENT' | 'FIXED');
              }}
            >
              <SelectTrigger aria-label={t('promotions.type')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PERCENT">{t('promotions.percent')}</SelectItem>
                <SelectItem value="FIXED">{t('promotions.fixed')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="pr-title">{t('promotions.titleField')}</Label>
            <Input id="pr-title" required {...register('title', { required: true })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pr-value">
              {t('promotions.value')} {type === 'PERCENT' ? '(%)' : '(DT)'}
            </Label>
            <Input
              id="pr-value"
              type="number"
              step="0.1"
              min="0"
              {...register('value', { valueAsNumber: true })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pr-min">{t('promotions.minSubtotal')}</Label>
            <Input
              id="pr-min"
              type="number"
              step="0.1"
              min="0"
              {...register('minSubtotal', { valueAsNumber: true })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pr-max">{t('promotions.maxDiscount')}</Label>
            <Input id="pr-max" type="number" step="0.1" min="0" {...register('maxDiscount')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pr-end">{t('promotions.endsAt')}</Label>
            <Input id="pr-end" type="date" {...register('endsAt')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pr-limit">{t('promotions.usageLimit')}</Label>
            <Input id="pr-limit" type="number" min="1" {...register('usageLimit')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pr-cust">{t('promotions.perCustomer')}</Label>
            <Input id="pr-cust" type="number" min="1" {...register('perCustomerLimit')} />
          </div>
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <Switch
              checked={watch('isActive')}
              onCheckedChange={(c) => {
                setValue('isActive', c);
              }}
            />
            {t('promotions.active')}
          </label>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="promo-form" disabled={formState.isSubmitting}>
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Promotions() {
  const { rid = '' } = useParams();
  const { t } = useTranslation();
  const list = useQuery({
    queryKey: keys.promotions(rid),
    queryFn: () => api<Promotion[]>(`/manage/restaurants/${rid}/promotions`),
  });
  const [editing, setEditing] = useState<{ promo: Promotion | null } | null>(null);
  if (list.isPending) return <PageSkeleton />;
  if (list.isError)
    return (
      <ErrorState
        onRetry={() => {
          void list.refetch();
        }}
      />
    );
  return (
    <>
      <PageHeader
        title={t('promotions.title')}
        actions={
          <Button
            onClick={() => {
              setEditing({ promo: null });
            }}
          >
            <Plus className="size-4" />
            {t('promotions.new')}
          </Button>
        }
      />
      {list.data.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('promotions.code')}</TableHead>
                <TableHead>{t('promotions.titleField')}</TableHead>
                <TableHead>{t('promotions.value')}</TableHead>
                <TableHead>{t('promotions.usage')}</TableHead>
                <TableHead>{t('promotions.active')}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.data.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono font-bold">{p.code}</TableCell>
                  <TableCell>{p.title}</TableCell>
                  <TableCell className="tabular-nums">
                    {p.type === 'PERCENT' ? `${p.value} %` : money(p.value)}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {p.usedCount}
                    {p.usageLimit ? ` / ${p.usageLimit}` : ''}
                  </TableCell>
                  <TableCell>{p.isActive ? t('common.yes') : t('common.no')}</TableCell>
                  <TableCell className="text-end">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${t('common.edit')} ${p.code}`}
                      onClick={() => {
                        setEditing({ promo: p });
                      }}
                    >
                      <Pencil className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {editing ? (
        <PromoDialog
          rid={rid}
          promo={editing.promo}
          onClose={() => {
            setEditing(null);
          }}
        />
      ) : null}
    </>
  );
}
