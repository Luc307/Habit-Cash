import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });

export async function enableRankedNotifications(): Promise<string | null> {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('competitive', { name: 'Competitive matches', importance: Notifications.AndroidImportance.HIGH });
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return null;
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return null;
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}
export async function showRankedNotification(_match: string) { /* Server push handles native delivery, including when closed. */ }
export function listenRankedNotifications(open: () => void): () => void {
  const handle = (response: Notifications.NotificationResponse) => {
    if (response.notification.request.content.data?.url === '/competitive') { open(); void Notifications.clearLastNotificationResponseAsync(); }
  };
  const last = Notifications.getLastNotificationResponse();
  if (last) handle(last);
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
