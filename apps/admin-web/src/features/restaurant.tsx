import { ImageUpload } from '@/components/app/image-upload';
import { PageHeader } from '@/components/app/page-header';
import { ErrorState, PageSkeleton } from '@/components/app/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { intlLocale } from '@/i18n';
import { type Branch, keys, type ManagedRestaurant, useRestaurant } from '@/lib/queries';
import { api, ApiError } from '@pickuply/api-client';
import { useQueryClient } from '@tanstack/react-query';

const apiOrigin = (import.meta.env as Record<string, string | undefined>).VITE_API_URL;
/** Printable poster with the table QR code, served by the API (D-068). */
const posterUrl = (branchId: string) =>
  `${apiOrigin ?? window.location.origin}/b/${branchId}/poster`;
import { Clock, MapPin, Pencil, Plus, QrCode, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { toast } from 'sonner';
import { apiErrorMessage } from '@/lib/errors';

const dayName = (d: number) =>
  new Intl.DateTimeFormat(intlLocale(), { weekday: 'long' }).format(new Date(2026, 10, 1 + d));

function ProfileCard({ r }: { r: ManagedRestaurant }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  // Only owners and managers edit the restaurant; staff, cashiers and cooks only see it (D-070).
  const canEdit = r.myRole === 'OWNER' || r.myRole === 'MANAGER';
  const { register, handleSubmit, setValue, watch, formState } = useForm({
    defaultValues: {
      name: r.name,
      description: r.description ?? '',
      phone: r.phone ?? '',
      email: r.email ?? '',
      logoUrl: r.logoUrl,
      coverUrl: r.coverUrl,
    },
  });
  const save = handleSubmit(async (v) => {
    try {
      await api(`/manage/restaurants/${r.id}`, {
        method: 'PATCH',
        body: {
          name: v.name,
          description: v.description || undefined,
          phone: v.phone || undefined,
          email: v.email || undefined,
          logoUrl: v.logoUrl ?? undefined,
          coverUrl: v.coverUrl ?? undefined,
        },
      });
      toast.success(t('common.saved'));
      await qc.invalidateQueries({ queryKey: keys.restaurant(r.id) });
    } catch (e) {
      toast.error(apiErrorMessage(e));
    }
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('restaurant.profile')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-6 lg:grid-cols-[1fr_2fr]"
          onSubmit={(e) => {
            void save(e);
          }}
        >
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
            <div className="space-y-2">
              <Label>{t('restaurant.logo')}</Label>
              <ImageUpload
                restaurantId={r.id}
                value={watch('logoUrl')}
                onChange={(u) => {
                  setValue('logoUrl', u, { shouldDirty: true });
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('restaurant.cover')}</Label>
              <ImageUpload
                restaurantId={r.id}
                aspect="aspect-video"
                value={watch('coverUrl')}
                onChange={(u) => {
                  setValue('coverUrl', u, { shouldDirty: true });
                }}
              />
            </div>
          </div>
          <fieldset className="space-y-4" disabled={!canEdit}>
            <div className="space-y-1.5">
              <Label htmlFor="r-name">{t('restaurant.name')}</Label>
              <Input id="r-name" {...register('name', { required: true })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="r-desc">{t('restaurant.description')}</Label>
              <Textarea id="r-desc" rows={4} {...register('description')} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="r-phone">{t('restaurant.phone')}</Label>
                <Input id="r-phone" type="tel" placeholder="+216…" {...register('phone')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="r-email">{t('restaurant.email')}</Label>
                <Input id="r-email" type="email" {...register('email')} />
              </div>
            </div>
            <Button type="submit" disabled={formState.isSubmitting}>
              {t('common.save')}
            </Button>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}

interface BranchForm {
  name: string;
  street: string;
  city: string;
  governorate: string;
  latitude: number;
  longitude: number;
  phone: string;
  basePrepMinutes: number;
  acceptingOrders: boolean;
  hours: { dayOfWeek: number; opensAt: string; closesAt: string }[];
}

function BranchDialog({
  restaurantId,
  branch,
  onClose,
}: {
  restaurantId: string;
  branch: Branch | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { register, handleSubmit, watch, setValue, formState } = useForm<BranchForm>({
    defaultValues: {
      name: branch?.name ?? '',
      street: branch?.street ?? '',
      city: branch?.city ?? '',
      governorate: branch?.governorate ?? 'Tunis',
      latitude: branch?.latitude ?? 36.8065,
      longitude: branch?.longitude ?? 10.1815,
      phone: branch?.phone ?? '',
      basePrepMinutes: branch?.basePrepMinutes ?? 12,
      acceptingOrders: branch?.acceptingOrders ?? true,
      hours:
        branch?.openingHours ??
        [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dayOfWeek: d, opensAt: '11:00', closesAt: '23:00' })),
    },
  });
  const hours = watch('hours');
  const save = handleSubmit(async (v) => {
    const body = {
      name: v.name,
      street: v.street,
      city: v.city,
      governorate: v.governorate,
      latitude: v.latitude,
      longitude: v.longitude,
      basePrepMinutes: v.basePrepMinutes,
      acceptingOrders: v.acceptingOrders,
      ...(v.phone ? { phone: v.phone } : {}),
    };
    try {
      const saved = await api<Branch>(
        branch ? `/manage/branches/${branch.id}` : `/manage/restaurants/${restaurantId}/branches`,
        { method: branch ? 'PATCH' : 'POST', body },
      );
      await api(`/manage/branches/${saved.id}/opening-hours`, { method: 'PUT', body: v.hours });
      toast.success(t('common.saved'));
      await qc.invalidateQueries({ queryKey: keys.restaurant(restaurantId) });
      onClose();
    } catch (e) {
      toast.error(
        e instanceof ApiError && e.code === 'PLAN_LIMIT_BRANCHES'
          ? t('restaurant.planLimit')
          : apiErrorMessage(e),
      );
    }
  });
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {branch ? t('restaurant.editBranch') : t('restaurant.newBranch')}
          </DialogTitle>
        </DialogHeader>
        <form
          id="branch-form"
          className="space-y-4"
          onSubmit={(e) => {
            void save(e);
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="b-name">{t('restaurant.name')}</Label>
              <Input id="b-name" required {...register('name', { required: true })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-phone">{t('restaurant.phone')}</Label>
              <Input id="b-phone" type="tel" {...register('phone')} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="b-street">{t('restaurant.street')}</Label>
              <Input id="b-street" required {...register('street', { required: true })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-city">{t('restaurant.city')}</Label>
              <Input id="b-city" required {...register('city', { required: true })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-gov">{t('restaurant.governorate')}</Label>
              <Input id="b-gov" required {...register('governorate', { required: true })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-lat">{t('restaurant.latitude')}</Label>
              <Input
                id="b-lat"
                type="number"
                step="0.000001"
                {...register('latitude', { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-lng">{t('restaurant.longitude')}</Label>
              <Input
                id="b-lng"
                type="number"
                step="0.000001"
                {...register('longitude', { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-prep">{t('restaurant.basePrep')}</Label>
              <Input
                id="b-prep"
                type="number"
                min="1"
                {...register('basePrepMinutes', { valueAsNumber: true })}
              />
            </div>
            <label className="flex items-center gap-2 self-end text-sm">
              <Switch
                checked={watch('acceptingOrders')}
                onCheckedChange={(c) => {
                  setValue('acceptingOrders', c);
                }}
              />
              {t('restaurant.accepting')}
            </label>
          </div>
          <section className="space-y-2">
            <h3 className="flex items-center gap-2 font-bold">
              <Clock className="size-4" aria-hidden />
              {t('restaurant.hours')}
            </h3>
            {hours.map((h, i) => (
              <div key={`${h.dayOfWeek}-${i}`} className="flex items-center gap-2">
                <select
                  aria-label={t('restaurant.day')}
                  className="h-9 rounded-md border bg-transparent px-2 text-sm"
                  value={h.dayOfWeek}
                  onChange={(e) => {
                    setValue(`hours.${i}.dayOfWeek`, Number(e.target.value));
                  }}
                >
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                    <option key={d} value={d}>
                      {dayName(d)}
                    </option>
                  ))}
                </select>
                <Input
                  type="time"
                  aria-label={t('restaurant.opens')}
                  className="w-32"
                  {...register(`hours.${i}.opensAt`)}
                />
                <Input
                  type="time"
                  aria-label={t('restaurant.closes')}
                  className="w-32"
                  {...register(`hours.${i}.closesAt`)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t('common.delete')}
                  onClick={() => {
                    setValue(
                      'hours',
                      hours.filter((_, j) => j !== i),
                    );
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setValue('hours', [
                  ...hours,
                  { dayOfWeek: 1, opensAt: '18:00', closesAt: '23:00' },
                ]);
              }}
            >
              <Plus className="size-4" />
              {t('restaurant.addSlot')}
            </Button>
          </section>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="branch-form" disabled={formState.isSubmitting}>
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Restaurant() {
  const { rid = '' } = useParams();
  const { t } = useTranslation();
  const restaurant = useRestaurant(rid);
  const [editing, setEditing] = useState<{ branch: Branch | null } | null>(null);
  if (restaurant.isPending) return <PageSkeleton />;
  if (restaurant.isError)
    return (
      <ErrorState
        onRetry={() => {
          void restaurant.refetch();
        }}
      />
    );
  const r = restaurant.data;
  return (
    <>
      <PageHeader title={t('restaurant.title')} />
      <div className="space-y-6">
        <ProfileCard r={r} />
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{t('restaurant.branches')}</CardTitle>
            {r.myRole === 'OWNER' || r.myRole === 'MANAGER' ? (
              <Button
                size="sm"
                onClick={() => {
                  setEditing({ branch: null });
                }}
              >
                <Plus className="size-4" />
                {t('restaurant.newBranch')}
              </Button>
            ) : null}
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {r.branches.map((b) => (
              <div key={b.id} className="flex items-start gap-3 rounded-lg border p-4">
                <MapPin className="mt-0.5 size-5 text-primary-text" aria-hidden />
                <div className="flex-1">
                  <p className="font-bold">{b.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {b.street}, {b.city}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {b.acceptingOrders ? t('restaurant.accepting') : '—'} · {b.openingHours.length}{' '}
                    {t('restaurant.hours').toLowerCase()}
                  </p>
                  <Button asChild variant="outline" size="sm" className="mt-3">
                    <a href={posterUrl(b.id)} target="_blank" rel="noopener noreferrer">
                      <QrCode className="size-4" aria-hidden />
                      {t('restaurant.tableQr')}
                    </a>
                  </Button>
                </div>
                {r.myRole === 'OWNER' || r.myRole === 'MANAGER' ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${t('common.edit')} ${b.name}`}
                    onClick={() => {
                      setEditing({ branch: b });
                    }}
                  >
                    <Pencil className="size-4" />
                  </Button>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      {editing ? (
        <BranchDialog
          restaurantId={rid}
          branch={editing.branch}
          onClose={() => {
            setEditing(null);
          }}
        />
      ) : null}
    </>
  );
}
