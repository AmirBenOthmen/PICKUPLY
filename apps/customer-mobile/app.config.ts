import type { ExpoConfig } from 'expo/config';

/**
 * PICKUPLY Customer — Expo configuration.
 * Environment (see .env.example): EXPO_PUBLIC_API_URL, EXPO_PUBLIC_TRACKING_HOST, EAS_PROJECT_ID.
 */
const env = process.env as Record<string, string | undefined>;
const trackingHost = env.EXPO_PUBLIC_TRACKING_HOST ?? 'pickuply.tn';
const easProjectId = env.EAS_PROJECT_ID;

const config: ExpoConfig = {
  name: 'PICKUPLY',
  slug: 'pickuply',
  scheme: 'pickuply',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#F8F5EF',
  ios: {
    bundleIdentifier: 'tn.pickuply.customer',
    supportsTablet: true,
    associatedDomains: [`applinks:${trackingHost}`],
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        'PICKUPLY uses your location to show restaurants near you.',
    },
  },
  android: {
    package: 'tn.pickuply.customer',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-foreground.png',
      monochromeImage: './assets/monochrome.png',
      backgroundColor: '#FF6B35',
    },
    permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION'],
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [{ scheme: 'https', host: trackingHost, pathPrefix: '/t/' }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  web: { favicon: './assets/favicon-192.png' },
  plugins: [
    'expo-router',
    'expo-status-bar',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 120,
        backgroundColor: '#F8F5EF',
        dark: { image: './assets/splash-icon.png', backgroundColor: '#0A0F1A' },
      },
    ],
    'expo-font',
    'expo-secure-store',
    'expo-localization',
    'expo-image',
    ['expo-notifications', { icon: './assets/monochrome.png', color: '#FF6B35' }],
    [
      'expo-location',
      { locationWhenInUsePermission: 'PICKUPLY uses your location to show restaurants near you.' },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: {
    ...(easProjectId ? { eas: { projectId: easProjectId } } : {}),
  },
};

export default config;
