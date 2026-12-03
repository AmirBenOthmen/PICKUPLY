import { PageHeader } from '@/components/app/page-header';
import { ErrorState, PageSkeleton } from '@/components/app/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { money } from '@/lib/format';
import { keys } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { api } from '@pickuply/api-client';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { toast } from 'sonner';
import { apiErrorMessage } from '@/lib/errors';

interface Plan {
  id: string;
  code: string;
  name: string;
  priceMonthly: number;
  currency: string;
  maxBranches: number | null;
  maxEmployees: number | null;
  features: string[];
}
interface SubscriptionData {
  subscription: { status: string; plan: Plan } | null;
  plans: Plan[];
  usage: { branches: number; employees: number };
}

export default function Subscription() {
  const { rid = '' } = useParams();
  const { t } = useTranslation();
  const data = useQuery({
    queryKey: keys.subscription(rid),
    queryFn: () => api<SubscriptionData>(`/manage/restaurants/${rid}/subscription`),
  });
  const request = useMutation({
    mutationFn: (planCode: string) =>
      api(`/manage/restaurants/${rid}/subscription/upgrade-requests`, {
        method: 'POST',
        body: { planCode },
      }),
    onSuccess: () => toast.success(t('subscription.requested')),
    onError: (e) => toast.error(apiErrorMessage(e)),
  });
  if (data.isPending) return <PageSkeleton />;
  if (data.isError)
    return (
      <ErrorState
        onRetry={() => {
          void data.refetch();
        }}
      />
    );
  const current = data.data.subscription?.plan;
  const limit = (n: number | null) => (n === null ? t('subscription.unlimited') : String(n));
  return (
    <>
      <PageHeader title={t('subscription.title')} />
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>
            {t('subscription.current')} : {current?.name ?? '—'}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-6 text-sm">
          <span>
            {t('subscription.branchesUsage', {
              used: data.data.usage.branches,
              max: limit(current?.maxBranches ?? null),
            })}
          </span>
          <span>
            {t('subscription.employeesUsage', {
              used: data.data.usage.employees,
              max: limit(current?.maxEmployees ?? null),
            })}
          </span>
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        {data.data.plans.map((p) => {
          const isCurrent = p.code === current?.code;
          return (
            <Card
              key={p.id}
              className={cn('flex flex-col', isCurrent && 'border-2 border-primary')}
            >
              <CardHeader>
                <CardTitle className="text-xl">{p.name}</CardTitle>
                <p className="font-display text-3xl font-extrabold">
                  {money(p.priceMonthly, p.currency)}
                  <span className="text-sm font-normal text-muted-foreground">
                    {' '}
                    {t('subscription.perMonth')}
                  </span>
                </p>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <ul className="flex-1 space-y-2 text-sm">
                  <li className="flex gap-2">
                    <Check className="size-4 text-success" aria-hidden />
                    {t('subscription.branchesUsage', {
                      used: '',
                      max: limit(p.maxBranches),
                    }).replace(/^\s*\/\s*/, '')}
                  </li>
                  <li className="flex gap-2">
                    <Check className="size-4 text-success" aria-hidden />
                    {t('subscription.employeesUsage', {
                      used: '',
                      max: limit(p.maxEmployees),
                    }).replace(/^\s*\/\s*/, '')}
                  </li>
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="size-4 text-success" aria-hidden />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  variant={isCurrent ? 'outline' : 'default'}
                  disabled={isCurrent || request.isPending}
                  onClick={() => {
                    request.mutate(p.code);
                  }}
                >
                  {isCurrent ? t('subscription.current') : t('subscription.request')}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
        <Info className="size-4" aria-hidden />
        {t('subscription.billingNote')}
      </p>
    </>
  );
}
