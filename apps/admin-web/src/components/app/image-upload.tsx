import { Button } from '@/components/ui/button';
import { apiBaseUrl, ApiError } from '@pickuply/api-client';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSession } from '@/lib/session';
import { apiErrorMessage } from '@/lib/errors';

/** Uploads to the API (validated server-side by magic bytes) and returns the public URL. */
export function ImageUpload({
  restaurantId,
  value,
  onChange,
  aspect = 'aspect-square',
}: {
  restaurantId: string;
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  aspect?: string;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const token = useSession((s) => s.session?.accessToken);

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await fetch(`${apiBaseUrl()}/v1/manage/restaurants/${restaurantId}/uploads`, {
        method: 'POST',
        headers: token ? { authorization: `Bearer ${token}` } : {},
        body,
      });
      const data = (await res.json()) as { url?: string; code?: string; message?: string };
      if (!res.ok || !data.url)
        throw new ApiError(res.status, data.code ?? 'ERROR', data.message ?? 'Upload failed');
      onChange(data.url);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div
        className={`relative ${aspect} w-full max-w-56 overflow-hidden rounded-lg border bg-muted`}
      >
        {value ? (
          <img src={value} alt="" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <ImagePlus className="size-8" aria-hidden />
          </div>
        )}
        {value ? (
          <Button
            type="button"
            size="icon"
            variant="secondary"
            className="absolute end-2 top-2 size-8"
            aria-label={t('common.delete')}
            onClick={() => {
              onChange(null);
            }}
          >
            <X className="size-4" />
          </Button>
        ) : null}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
          e.target.value = '';
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}{' '}
        {t('menu.upload')}
      </Button>
      <p className="text-xs text-muted-foreground">{error ?? t('menu.uploadHint')}</p>
    </div>
  );
}
