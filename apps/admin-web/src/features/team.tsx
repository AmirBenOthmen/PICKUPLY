import { PageHeader } from '@/components/app/page-header';
import { ErrorState, PageSkeleton } from '@/components/app/states';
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
import { keys, useRestaurant } from '@/lib/queries';
import { api } from '@pickuply/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { toast } from 'sonner';
import { apiErrorMessage } from '@/lib/errors';

/** Roles a team member can have (D-070): STAFF does till and kitchen; CASHIER and COOK one each. */
type EmployeeRole = 'MANAGER' | 'STAFF' | 'CASHIER' | 'COOK';
const JOB_ROLES = ['STAFF', 'CASHIER', 'COOK'] as const;

interface Member {
  id: string;
  role: 'OWNER' | EmployeeRole;
  active: boolean;
  user: { id: string; email: string; firstName: string; lastName: string };
  branches: { id: string; name: string }[];
}

export default function Team() {
  const { rid = '' } = useParams();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const restaurant = useRestaurant(rid);
  const team = useQuery({
    queryKey: keys.team(rid),
    queryFn: () => api<Member[]>(`/manage/restaurants/${rid}/employees`),
  });
  const [inviting, setInviting] = useState(false);
  const form = useForm({
    defaultValues: {
      email: '',
      firstName: '',
      lastName: '',
      role: 'STAFF' as EmployeeRole,
      branchId: 'all',
    },
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: object }) =>
      api(`/manage/employees/${id}`, { method: 'PATCH', body }),
    onSuccess: () => {
      toast.success(t('common.saved'));
      void qc.invalidateQueries({ queryKey: keys.team(rid) });
    },
    onError: (e) => toast.error(apiErrorMessage(e)),
  });
  const invite = form.handleSubmit(async (v) => {
    try {
      await api(`/manage/restaurants/${rid}/employees`, {
        method: 'POST',
        body: {
          email: v.email,
          firstName: v.firstName,
          lastName: v.lastName,
          role: v.role,
          branchIds: v.branchId === 'all' ? [] : [v.branchId],
        },
      });
      toast.success(t('team.invited'));
      setInviting(false);
      form.reset();
      await qc.invalidateQueries({ queryKey: keys.team(rid) });
    } catch (e) {
      toast.error(apiErrorMessage(e));
    }
  });

  if (team.isPending || restaurant.isPending) return <PageSkeleton />;
  if (team.isError || restaurant.isError)
    return (
      <ErrorState
        onRetry={() => {
          void team.refetch();
        }}
      />
    );
  return (
    <>
      <PageHeader
        title={t('team.title')}
        actions={
          <Button
            onClick={() => {
              setInviting(true);
            }}
          >
            <UserPlus className="size-4" />
            {t('team.invite')}
          </Button>
        }
      />
      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('team.name')}</TableHead>
              <TableHead className="hidden md:table-cell">{t('team.email')}</TableHead>
              <TableHead>{t('team.role')}</TableHead>
              <TableHead className="hidden sm:table-cell">{t('team.branches')}</TableHead>
              <TableHead>{t('team.active')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {team.data.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="font-medium">
                  {m.user.firstName} {m.user.lastName}
                </TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">
                  {m.user.email}
                </TableCell>
                <TableCell>
                  {m.role === 'OWNER' ? (
                    t('team.roles.OWNER')
                  ) : (
                    <Select
                      value={m.role}
                      onValueChange={(role) => {
                        update.mutate({ id: m.id, body: { role } });
                      }}
                    >
                      <SelectTrigger className="h-8 w-52" aria-label={t('team.role')}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MANAGER">{t('team.roles.MANAGER')}</SelectItem>
                        {JOB_ROLES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {t(`team.roles.${r}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {m.branches.length === 0
                    ? t('team.allBranches')
                    : m.branches.map((b) => b.name).join(', ')}
                </TableCell>
                <TableCell>
                  {m.role === 'OWNER' ? (
                    '—'
                  ) : (
                    <Switch
                      checked={m.active}
                      aria-label={`${t('team.active')} — ${m.user.firstName}`}
                      onCheckedChange={(active) => {
                        update.mutate({ id: m.id, body: { active } });
                      }}
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Dialog open={inviting} onOpenChange={setInviting}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('team.invite')}</DialogTitle>
          </DialogHeader>
          <form
            id="invite-form"
            className="space-y-4"
            onSubmit={(e) => {
              void invite(e);
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="i-first">{t('team.firstName')}</Label>
                <Input id="i-first" required {...form.register('firstName', { required: true })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="i-last">{t('team.lastName')}</Label>
                <Input id="i-last" required {...form.register('lastName', { required: true })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="i-email">{t('team.email')}</Label>
              <Input
                id="i-email"
                type="email"
                required
                {...form.register('email', { required: true })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t('team.role')}</Label>
                <Select
                  value={form.watch('role')}
                  onValueChange={(v) => {
                    form.setValue('role', v as EmployeeRole);
                  }}
                >
                  <SelectTrigger aria-label={t('team.role')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {restaurant.data.myRole === 'OWNER' ? (
                      <SelectItem value="MANAGER">{t('team.roles.MANAGER')}</SelectItem>
                    ) : null}
                    {JOB_ROLES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {t(`team.roles.${r}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t('team.branches')}</Label>
                <Select
                  value={form.watch('branchId')}
                  onValueChange={(v) => {
                    form.setValue('branchId', v);
                  }}
                >
                  <SelectTrigger aria-label={t('team.branches')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('team.allBranches')}</SelectItem>
                    {restaurant.data.branches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </form>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setInviting(false);
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="invite-form" disabled={form.formState.isSubmitting}>
              {t('team.invite')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
