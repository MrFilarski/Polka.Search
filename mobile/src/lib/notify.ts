import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function askForNotifications(channel: string, name: string): Promise<boolean> {
  // Android pokazuje pytanie o zgodę dopiero, gdy istnieje kanał
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(channel, { name, importance: Notifications.AndroidImportance.HIGH });
  const { granted } = await Notifications.getPermissionsAsync();
  return granted || (await Notifications.requestPermissionsAsync()).granted;
}
