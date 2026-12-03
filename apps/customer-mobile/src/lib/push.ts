import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import { EAS_PROJECT_ID } from './config';

Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
});

/** Expo Go cannot receive remote push notifications (SDK 53+): use a development build. */
export const isExpoGo = () => Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/**
 * Registers this device for order notifications. Requires a physical device, a development or
 * store build (not Expo Go) and an EAS project id (EAS_PROJECT_ID); otherwise it is skipped
 * silently and in-app notifications + live tracking still work.
 */
export async function registerForPush(): Promise<'registered' | 'denied' | 'unavailable'> {
  if (!Device.isDevice || !EAS_PROJECT_ID || isExpoGo()) return 'unavailable';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('orders', {
      name: 'Orders',
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#FF6B35',
    });
  }
  const current = await Notifications.getPermissionsAsync();
  const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return 'denied';
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: EAS_PROJECT_ID });
  await api('/me/push-devices', {
    method: 'POST',
    body: { token, platform: Platform.OS === 'ios' ? 'ios' : 'android' },
  });
  return 'registered';
}
