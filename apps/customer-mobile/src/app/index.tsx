import { Redirect } from 'expo-router';
import { usePreferences } from '../lib/preferences';

/** Entry: first launch shows onboarding; afterwards straight to the app (guest browsing allowed). */
export default function Index() {
  const onboarded = usePreferences((s) => s.onboarded);
  return <Redirect href={onboarded ? '/(tabs)' : '/onboarding'} />;
}
