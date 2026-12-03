import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** API origin. Falls back to the Android emulator / iOS simulator host for local development. */
const env = process.env as Record<string, string | undefined>;

export const API_URL = (
  env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000')
).replace(/\/$/, '');

export const EAS_PROJECT_ID: string | undefined = (
  Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined
)?.eas?.projectId;
