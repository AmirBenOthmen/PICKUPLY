import './index.css';
import './i18n';
import './lib/theme';
import './lib/session';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useLocale } from '@/i18n';
import { ApiError } from '@pickuply/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Direction } from 'radix-ui';
import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { router } from './router';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, e) =>
        !(e instanceof ApiError && e.status >= 400 && e.status < 500) && count < 2,
    },
  },
});

/** Radix popovers/menus and toasts follow the language direction (Arabic: RTL). */
function DirectionRoot({ children }: { children: ReactNode }) {
  const { dir } = useLocale();
  return (
    <Direction.Provider dir={dir}>
      {children}
      <Toaster richColors dir={dir} position={dir === 'rtl' ? 'top-left' : 'top-right'} />
    </Direction.Provider>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <DirectionRoot>
        <TooltipProvider>
          <RouterProvider router={router} />
        </TooltipProvider>
      </DirectionRoot>
    </QueryClientProvider>
  </StrictMode>,
);
