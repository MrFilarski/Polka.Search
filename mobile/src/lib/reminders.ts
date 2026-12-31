import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { CalendarEvent } from '../../../lib/calendar.ts';
import { planReminders, reminderText } from './reminders-plan';

const CHANNEL = 'calendar';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function askForReminders(): Promise<boolean> {
  // Android pokazuje pytanie o zgodę dopiero, gdy istnieje kanał
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Kalendarz', importance: Notifications.AndroidImportance.HIGH });
  const { granted } = await Notifications.getPermissionsAsync();
  return granted || (await Notifications.requestPermissionsAsync()).granted;
}

let last: Promise<void> = Promise.resolve();
// Planuje od nowa po każdej zmianie. Jedno po drugim, bo równoległe planowanie dałoby podwójne powiadomienia.
export function syncReminders(events: CalendarEvent[], showTitle: boolean): Promise<void> {
  last = last.then(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const r of planReminders(events, Date.now())) {
      await Notifications.scheduleNotificationAsync({
        content: { ...reminderText(r, showTitle), data: { screen: 'calendar' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
      });
    }
  }).catch(() => {});
  return last;
}
