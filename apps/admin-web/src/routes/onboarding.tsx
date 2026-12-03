import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { keys } from '@/lib/queries';
import { zodResolver } from '@hookform/resolvers/zod';
import { api } from '@pickuply/api-client';
import { createRestaurantSchema } from '@pickuply/validation';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { apiErrorMessage } from '@/lib/errors';
import type { z } from 'zod';

export default function Onboarding() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { register, handleSubmit, formState } = useForm<z.input<typeof createRestaurantSchema>>({
    resolver: zodResolver(createRestaurantSchema),
  });
  const submit = handleSubmit(async (values) => {
    try {
      const r = await api<{ id: string }>('/restaurants', { method: 'POST', body: values });
      await qc.invalidateQueries({ queryKey: keys.me });
      await navigate(`/r/${r.id}/restaurant`);
    } catch (e) {
      toast.error(apiErrorMessage(e));
    }
  });
  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <Card className="w-full max-w-lg">
        <CardContent className="space-y-6 p-8">
          <img src="/logo-mark.svg" alt="" className="size-12" />
          <div>
            <h1 className="text-3xl font-extrabold">{t('onboarding.title')}</h1>
            <p className="mt-1 text-muted-foreground">{t('onboarding.subtitle')}</p>
          </div>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              void submit(e);
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="name">{t('onboarding.name')}</Label>
              <Input
                id="name"
                {...register('name')}
                aria-invalid={Boolean(formState.errors.name)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">{t('onboarding.description')}</Label>
              <Textarea id="description" rows={3} {...register('description')} />
            </div>
            <Button
              type="submit"
              className="h-11 w-full font-bold"
              disabled={formState.isSubmitting}
            >
              {t('onboarding.submit')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
