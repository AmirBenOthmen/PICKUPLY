import { Redirect } from 'expo-router';
import { useAuth } from '../lib/auth';
import { usePreferences } from '../lib/preferences';

export default function Index() {
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const branch = usePreferences((s) => s.branch);
  if (!signedIn) return <Redirect href="/login" />;
  return <Redirect href={branch ? '/(main)' : '/branches'} />;
}
