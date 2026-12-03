import { AppShell } from '@/components/app/app-shell';
import { PageSkeleton } from '@/components/app/states';
import { useMe } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router';

const Login = lazy(() => import('./routes/login'));
const Home = lazy(() => import('./routes/home'));
const Onboarding = lazy(() => import('./routes/onboarding'));
const Overview = lazy(() => import('./features/overview'));
const Orders = lazy(() => import('./features/orders'));
const Menu = lazy(() => import('./features/menu'));
const Analytics = lazy(() => import('./features/analytics'));
const Promotions = lazy(() => import('./features/promotions'));
const Team = lazy(() => import('./features/team'));
const Restaurant = lazy(() => import('./features/restaurant'));
const Subscription = lazy(() => import('./features/subscription'));
const PlatformOverview = lazy(() =>
  import('./features/platform/platform').then((m) => ({ default: m.PlatformOverview })),
);
const PlatformRestaurants = lazy(() =>
  import('./features/platform/platform').then((m) => ({ default: m.PlatformRestaurants })),
);
const PlatformUsers = lazy(() =>
  import('./features/platform/platform').then((m) => ({ default: m.PlatformUsers })),
);
const PlatformAudit = lazy(() =>
  import('./features/platform/platform').then((m) => ({ default: m.PlatformAudit })),
);

/** Client-side guard for navigation only; every API call is authorized by the server. */
function RequireAuth() {
  const session = useSession((s) => s.session);
  if (!session) return <Navigate to="/login" replace />;
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Outlet />
    </Suspense>
  );
}

function RequireSuperAdmin() {
  const me = useMe();
  if (me.isPending) return <PageSkeleton />;
  if (me.data?.platformRole !== 'SUPER_ADMIN') return <Navigate to="/" replace />;
  return <Outlet />;
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <Suspense fallback={null}>
        <Login />
      </Suspense>
    ),
  },
  {
    element: <RequireAuth />,
    children: [
      { index: true, element: <Home /> },
      { path: 'onboarding', element: <Onboarding /> },
      {
        element: <AppShell />,
        children: [
          {
            path: 'r/:rid',
            children: [
              { index: true, element: <Overview /> },
              { path: 'orders', element: <Orders /> },
              { path: 'menu', element: <Menu /> },
              { path: 'analytics', element: <Analytics /> },
              { path: 'promotions', element: <Promotions /> },
              { path: 'team', element: <Team /> },
              { path: 'restaurant', element: <Restaurant /> },
              { path: 'subscription', element: <Subscription /> },
            ],
          },
          {
            path: 'platform',
            element: <RequireSuperAdmin />,
            children: [
              { index: true, element: <PlatformOverview /> },
              { path: 'restaurants', element: <PlatformRestaurants /> },
              { path: 'users', element: <PlatformUsers /> },
              { path: 'audit', element: <PlatformAudit /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
