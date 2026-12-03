import { PageSkeleton } from '@/components/app/states';
import { lastRestaurant } from '@/lib/last-restaurant';
import { useMe } from '@/lib/queries';
import { Navigate } from 'react-router';

/**
 * Sends each user to the right workspace: the last restaurant they worked on, otherwise their
 * first active restaurant (alphabetical), the platform for admins, or onboarding.
 */
export default function Home() {
  const me = useMe();
  if (me.isPending) return <PageSkeleton />;
  const memberships = [...(me.data?.memberships ?? [])].sort(
    (a, b) =>
      Number(b.restaurant.status === 'ACTIVE') - Number(a.restaurant.status === 'ACTIVE') ||
      a.restaurant.name.localeCompare(b.restaurant.name),
  );
  const remembered = memberships.find((m) => m.restaurant.id === lastRestaurant.get());
  const target = remembered ?? memberships[0];
  if (target) return <Navigate to={`/r/${target.restaurant.id}`} replace />;
  if (me.data?.platformRole === 'SUPER_ADMIN') return <Navigate to="/platform" replace />;
  return <Navigate to="/onboarding" replace />;
}
