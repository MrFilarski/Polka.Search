import * as Notifications from 'expo-notifications';
import type { CalendarEvent } from '../../../lib/calendar.ts';
import { askForNotifications } from './notify';
import { planReminders, reminderText } from './reminders-plan';

const CHANNEL = 'calendar';

export const askForReminders = () => askForNotifications(CHANNEL, 'Kalendarz');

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
