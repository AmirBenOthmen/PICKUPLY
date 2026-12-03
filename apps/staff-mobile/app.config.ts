import type { ExpoConfig } from 'expo/config';

/** PICKUPLY Staff — kitchen and counter app (phones and tablets, any orientation). */
const env = process.env as Record<string, string | undefined>;
const easProjectId = env.EAS_PROJECT_ID;

const config: ExpoConfig = {
  name: 'PICKUPLY Staff',
  slug: 'pickuply-staff',
  scheme: 'pickuply-staff',
  version: '1.0.0',
  orientation: 'default',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#0A0F1A',
  ios: {
    bundleIdentifier: 'tn.pickuply.staff',
    supportsTablet: true,
    requireFullScreen: false,
    infoPlist: { NSCameraUsageDescription: 'PICKUPLY Staff scans customer pickup QR codes.' },
  },
  android: {
    package: 'tn.pickuply.staff',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-foreground.png',
      monochromeImage: './assets/monochrome.png',
      backgroundColor: '#111827',
    },
    permissions: ['CAMERA'],
  },
  plugins: [
    'expo-router',
    'expo-status-bar',
    [
      'expo-splash-screen',
      { image: './assets/splash-icon.png', imageWidth: 120, backgroundColor: '#0A0F1A' },
    ],
    'expo-font',
    'expo-secure-store',
    'expo-localization',
    [
      'expo-camera',
      {
        cameraPermission: 'PICKUPLY Staff scans customer pickup QR codes.',
        recordAudioAndroid: false,
      },
    ],
    'expo-audio',
    ['expo-notifications', { icon: './assets/monochrome.png', color: '#FF6B35' }],
  ],
  experiments: { typedRoutes: true },
  extra: { ...(easProjectId ? { eas: { projectId: easProjectId } } : {}) },
};

export default config;
