import { ImageUpload } from '@/components/app/image-upload';
import { PageHeader } from '@/components/app/page-header';
import { EmptyState, ErrorState, PageSkeleton } from '@/components/app/states';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import { Textarea } from '@/components/ui/textarea';
import { fromMinor, money, toMinor } from '@/lib/format';
import { keys, useRestaurant } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { api } from '@pickuply/api-client';
import { productSchema } from '@pickuply/validation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImageOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { type Control, useFieldArray, useForm, type UseFormRegister } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { toast } from 'sonner';
import { apiErrorMessage } from '@/lib/errors';

interface MenuProduct {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  price: number;
  prepMinutes: number;
  isAvailable: boolean;
  isFeatured: boolean;
  tags: string[];
  position: number;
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
    extras: { id: string; name: string; priceDelta: number; isAvailable: boolean }[];
  }[];
}
interface MenuCategory {
  id: string;
  name: string;
  isActive: boolean;
  products: MenuProduct[];
}

/** Form values use dinars (what owners type); converted to millimes on submit. */
interface ProductForm {
  categoryId: string;
  name: string;
  description: string;
  imageUrl: string | null;
  price: number;
  prepMinutes: number;
  isAvailable: boolean;
  isFeatured: boolean;
  tags: string;
  variants: {
    id?: string;
    name: string;
    priceDelta: number;
    isDefault: boolean;
    isAvailable: boolean;
  }[];
  extraGroups: {
    id?: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    extras: { id?: string; name: string; priceDelta: number; isAvailable: boolean }[];
  }[];
}

const toForm = (p: MenuProduct | null, categoryId: string): ProductForm => ({
  categoryId: p?.categoryId ?? categoryId,
  name: p?.name ?? '',
  description: p?.description ?? '',
  imageUrl: p?.imageUrl ?? null,
  price: p ? fromMinor(p.price) : 0,
  prepMinutes: p?.prepMinutes ?? 8,
  isAvailable: p?.isAvailable ?? true,
  isFeatured: p?.isFeatured ?? false,
  tags: p?.tags.join(', ') ?? '',
  variants:
    p?.variants.map((v) => ({
      id: v.id,
      name: v.name,
      priceDelta: fromMinor(v.priceDelta),
      isDefault: v.isDefault,
      isAvailable: v.isAvailable,
    })) ?? [],
  extraGroups:
    p?.extraGroups.map((g) => ({
      id: g.id,
      name: g.name,
      minSelect: g.minSelect,
      maxSelect: g.maxSelect,
      extras: g.extras.map((e) => ({
        id: e.id,
        name: e.name,
        priceDelta: fromMinor(e.priceDelta),
        isAvailable: e.isAvailable,
      })),
    })) ?? [],
});

function Extras({
  control,
  register,
  group,
}: {
  control: Control<ProductForm>;
  register: UseFormRegister<ProductForm>;
  group: number;
}) {
  const { t } = useTranslation();
  const extras = useFieldArray({ control, name: `extraGroups.${group}.extras` });
  return (
    <div className="space-y-2 ps-4">
      {extras.fields.map((f, i) => (
        <div key={f.id} className="flex items-center gap-2">
          <Input
            placeholder={t('menu.variantName')}
            aria-label={t('menu.variantName')}
            {...register(`extraGroups.${group}.extras.${i}.name`)}
          />
          <Input
            type="number"
            step="0.1"
            className="w-28"
            aria-label={t('menu.priceDelta')}
            {...register(`extraGroups.${group}.extras.${i}.priceDelta`, { valueAsNumber: true })}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('common.delete')}
            onClick={() => {
              extras.remove(i);
            }}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => {
          extras.append({ name: '', priceDelta: 0, isAvailable: true });
        }}
      >
        <Plus className="size-4" />
        {t('menu.addExtra')}
      </Button>
    </div>
  );
}

function ProductEditor({
  restaurantId,
  categories,
  product,
  categoryId,
  onClose,
}: {
  restaurantId: string;
  categories: MenuCategory[];
  product: MenuProduct | null;
  categoryId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { register, control, handleSubmit, watch, setValue, formState } = useForm<ProductForm>({
    defaultValues: toForm(product, categoryId),
  });
  const variants = useFieldArray({ control, name: 'variants' });
  const groups = useFieldArray({ control, name: 'extraGroups' });

  const save = handleSubmit(async (v) => {
    const payload = productSchema.safeParse({
      categoryId: v.categoryId,
      name: v.name,
      ...(v.description.trim() ? { description: v.description.trim() } : {}),
      ...(v.imageUrl ? { imageUrl: v.imageUrl } : {}),
      price: toMinor(v.price),
      prepMinutes: v.prepMinutes,
      isAvailable: v.isAvailable,
      isFeatured: v.isFeatured,
      tags: v.tags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      variants: v.variants.map((x) => ({
        ...(x.id ? { id: x.id } : {}),
        name: x.name,
        priceDelta: toMinor(x.priceDelta || 0),
        isDefault: x.isDefault,
        isAvailable: x.isAvailable,
      })),
      extraGroups: v.extraGroups.map((g) => ({
        ...(g.id ? { id: g.id } : {}),
        name: g.name,
        minSelect: g.minSelect,
        maxSelect: g.maxSelect,
        extras: g.extras.map((e) => ({
          ...(e.id ? { id: e.id } : {}),
          name: e.name,
          priceDelta: toMinor(e.priceDelta || 0),
          isAvailable: e.isAvailable,
        })),
      })),
    });
    if (!payload.success) {
      // Messages come localized from @pickuply/validation; prefix them with the field label.
      const fields: Record<string, string> = {
        name: t('menu.name'),
        description: t('menu.description'),
        basePrice: t('menu.price'),
        prepMinutes: t('menu.prepMinutes'),
        categoryId: t('menu.category'),
        tags: t('menu.tags'),
        variants: t('menu.variants'),
        extraGroups: t('menu.extraGroups'),
      };
      const lines = payload.error.issues.map((i) => {
        const label = fields[String(i.path[0])];
        return label ? `${label} : ${i.message}` : i.message;
      });
      toast.error([...new Set(lines)].join('\n'));
      return;
    }
    try {
      await api(
        product ? `/manage/products/${product.id}` : `/manage/restaurants/${restaurantId}/products`,
        { method: product ? 'PUT' : 'POST', body: payload.data },
      );
      toast.success(t('common.saved'));
      await qc.invalidateQueries({ queryKey: keys.menu(restaurantId) });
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
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{product ? t('menu.editProduct') : t('menu.newProduct')}</DialogTitle>
        </DialogHeader>
        <form
          id="product-form"
          className="grid gap-5 sm:grid-cols-[200px_1fr]"
          onSubmit={(e) => {
            void save(e);
          }}
        >
          <ImageUpload
            restaurantId={restaurantId}
            value={watch('imageUrl')}
            onChange={(url) => {
              setValue('imageUrl', url, { shouldDirty: true });
            }}
          />
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="p-name">{t('menu.name')}</Label>
              <Input id="p-name" required {...register('name', { required: true })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-desc">{t('menu.description')}</Label>
              <Textarea id="p-desc" rows={2} {...register('description')} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-price">{t('menu.price')}</Label>
                <Input
                  id="p-price"
                  type="number"
                  step="0.1"
                  min="0"
                  {...register('price', { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-prep">{t('menu.prepMinutes')}</Label>
                <Input
                  id="p-prep"
                  type="number"
                  min="0"
                  {...register('prepMinutes', { valueAsNumber: true })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t('menu.category')}</Label>
              <Select
                value={watch('categoryId')}
                onValueChange={(v) => {
                  setValue('categoryId', v);
                }}
              >
                <SelectTrigger aria-label={t('menu.category')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-tags">{t('menu.tags')}</Label>
              <Input id="p-tags" {...register('tags')} />
            </div>
            <div className="flex gap-6">
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={watch('isAvailable')}
                  onCheckedChange={(c) => {
                    setValue('isAvailable', c);
                  }}
                />
                {t('menu.available')}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={watch('isFeatured')}
                  onCheckedChange={(c) => {
                    setValue('isFeatured', c);
                  }}
                />
                {t('menu.featured')}
              </label>
            </div>
          </div>
          <section className="space-y-2 sm:col-span-2">
            <h3 className="font-bold">{t('menu.variants')}</h3>
            {variants.fields.map((f, i) => (
              <div key={f.id} className="flex items-center gap-2">
                <Input
                  placeholder={t('menu.variantName')}
                  aria-label={t('menu.variantName')}
                  {...register(`variants.${i}.name`)}
                />
                <Input
                  type="number"
                  step="0.1"
                  className="w-28"
                  aria-label={t('menu.priceDelta')}
                  {...register(`variants.${i}.priceDelta`, { valueAsNumber: true })}
                />
                <label className="flex items-center gap-1 text-xs">
                  <input
                    type="radio"
                    name="default-variant"
                    checked={watch(`variants.${i}.isDefault`)}
                    onChange={() => {
                      variants.fields.forEach((_, j) => {
                        setValue(`variants.${j}.isDefault`, j === i);
                      });
                    }}
                  />
                  {t('menu.default')}
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t('common.delete')}
                  onClick={() => {
                    variants.remove(i);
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
                variants.append({
                  name: '',
                  priceDelta: 0,
                  isDefault: variants.fields.length === 0,
                  isAvailable: true,
                });
              }}
            >
              <Plus className="size-4" />
              {t('menu.addVariant')}
            </Button>
          </section>
          <section className="space-y-3 sm:col-span-2">
            <h3 className="font-bold">{t('menu.extraGroups')}</h3>
            {groups.fields.map((f, g) => (
              <Card key={f.id} className="gap-2 p-3">
                <div className="flex items-center gap-2">
                  <Input
                    placeholder={t('menu.groupName')}
                    aria-label={t('menu.groupName')}
                    {...register(`extraGroups.${g}.name`)}
                  />
                  <Input
                    type="number"
                    min="0"
                    className="w-20"
                    aria-label={t('menu.min')}
                    title={t('menu.min')}
                    {...register(`extraGroups.${g}.minSelect`, { valueAsNumber: true })}
                  />
                  <Input
                    type="number"
                    min="1"
                    className="w-20"
                    aria-label={t('menu.max')}
                    title={t('menu.max')}
                    {...register(`extraGroups.${g}.maxSelect`, { valueAsNumber: true })}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t('common.delete')}
                    onClick={() => {
                      groups.remove(g);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <Extras control={control} register={register} group={g} />
              </Card>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                groups.append({
                  name: '',
                  minSelect: 0,
                  maxSelect: 1,
                  extras: [{ name: '', priceDelta: 0, isAvailable: true }],
                });
              }}
            >
              <Plus className="size-4" />
              {t('menu.addGroup')}
            </Button>
          </section>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="product-form" disabled={formState.isSubmitting}>
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Menu() {
  const { rid = '' } = useParams();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const restaurant = useRestaurant(rid);
  const menu = useQuery({
    queryKey: keys.menu(rid),
    queryFn: () => api<MenuCategory[]>(`/manage/restaurants/${rid}/menu`),
  });
  const [active, setActive] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ product: MenuProduct | null } | null>(null);
  const [deleting, setDeleting] = useState<MenuProduct | null>(null);
  const [newCategory, setNewCategory] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: keys.menu(rid) });

  const addCategory = useMutation({
    mutationFn: () =>
      api(`/manage/restaurants/${rid}/categories`, {
        method: 'POST',
        body: { name: newCategory.trim(), position: menu.data?.length ?? 0 },
      }),
    onSuccess: () => {
      setNewCategory('');
      void refresh();
    },
    onError: (e) => toast.error(apiErrorMessage(e)),
  });
  const toggle = useMutation({
    mutationFn: (p: MenuProduct) =>
      api(`/manage/products/${p.id}/availability`, {
        method: 'PATCH',
        body: { isAvailable: !p.isAvailable },
      }),
    onSettled: () => refresh(),
  });
  const remove = useMutation({
    mutationFn: (p: MenuProduct) => api(`/manage/products/${p.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleting(null);
      void refresh();
      toast.success(t('common.saved'));
    },
    onError: (e) => toast.error(apiErrorMessage(e)),
  });

  if (menu.isPending || restaurant.isPending) return <PageSkeleton />;
  if (menu.isError || restaurant.isError)
    return (
      <ErrorState
        onRetry={() => {
          void menu.refetch();
        }}
      />
    );
  const current = menu.data.find((c) => c.id === active) ?? menu.data[0];

  return (
    <>
      <PageHeader
        title={t('menu.title')}
        actions={
          current ? (
            <Button
              onClick={() => {
                setEditing({ product: null });
              }}
            >
              <Plus className="size-4" />
              {t('menu.newProduct')}
            </Button>
          ) : null
        }
      />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
            {t('menu.categories')}
          </h2>
          <ul className="space-y-1">
            {menu.data.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => {
                    setActive(c.id);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md px-3 py-2 text-start text-sm font-medium',
                    c.id === current?.id ? 'bg-inverse text-inverse-foreground' : 'hover:bg-muted',
                  )}
                >
                  {c.name} <span className="text-xs opacity-70">{c.products.length}</span>
                </button>
              </li>
            ))}
          </ul>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newCategory.trim()) addCategory.mutate();
            }}
          >
            <Input
              placeholder={t('menu.newCategory')}
              aria-label={t('menu.categoryName')}
              value={newCategory}
              onChange={(e) => {
                setNewCategory(e.target.value);
              }}
            />
            <Button
              type="submit"
              size="icon"
              variant="outline"
              aria-label={t('common.add')}
              disabled={addCategory.isPending}
            >
              <Plus className="size-4" />
            </Button>
          </form>
        </aside>
        <section className="space-y-3">
          {!current || current.products.length === 0 ? (
            <EmptyState message={t('menu.emptyCategory')} />
          ) : (
            current.products.map((p) => (
              <Card key={p.id} className="flex-row items-center gap-4 p-3">
                {p.imageUrl ? (
                  <img
                    src={p.imageUrl}
                    alt=""
                    className="size-16 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex size-16 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-text">
                    <ImageOff className="size-5" aria-hidden />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'truncate font-bold',
                      !p.isAvailable && 'text-muted-foreground line-through',
                    )}
                  >
                    {p.name}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {money(p.price, restaurant.data.currency)}
                    {p.variants.length > 0
                      ? ` · ${p.variants.length} ${t('menu.variants').toLowerCase()}`
                      : ''}
                  </p>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={p.isAvailable}
                    onCheckedChange={() => {
                      toggle.mutate(p);
                    }}
                    aria-label={`${t('menu.available')} — ${p.name}`}
                  />
                  <span className="hidden sm:inline">{t('menu.available')}</span>
                </label>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${t('common.edit')} ${p.name}`}
                  onClick={() => {
                    setEditing({ product: p });
                  }}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${t('common.delete')} ${p.name}`}
                  onClick={() => {
                    setDeleting(p);
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </Card>
            ))
          )}
        </section>
      </div>
      {editing && current ? (
        <ProductEditor
          restaurantId={rid}
          categories={menu.data}
          product={editing.product}
          categoryId={current.id}
          onClose={() => {
            setEditing(null);
          }}
        />
      ) : null}
      <AlertDialog
        open={deleting !== null}
        onOpenChange={(o) => {
          if (!o) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('menu.deleteConfirm', { name: deleting?.name ?? '' })}
            </AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleting) remove.mutate(deleting);
              }}
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
