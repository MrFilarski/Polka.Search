import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { AppState } from 'react-native';
import { alertFor, merge, type Waiting } from './chat-alerts-plan';
import { askForNotifications } from './notify';
import { readJson, writeJson } from './storage';
import { rpc, supabase } from './supabase';

// Telefon sam sprawdza nowości, więc Google ani Expo nie dowiadują się, kiedy ktoś do kogoś pisze.
// Cena: system uruchamia zadanie najczęściej co 15 minut, a przy oszczędzaniu baterii rzadziej.
const TASK = 'polka-chat-alerts';
const CHANNEL = 'chat';
const SEEN = 'chat-alerts-seen-v1';

export async function checkChat(notify: boolean) {
  const session = supabase && (await supabase.auth.getSession()).data.session;
  if (!session) return;
  const [now] = await rpc<Waiting[]>('chat_waiting');
  const all = (await readJson<Record<string, Waiting>>(SEEN)) ?? {};
  const seen = all[session.user.id] ?? null;
  const body = alertFor(seen, now);
  await writeJson(SEEN, { [session.user.id]: merge(seen, now) });
  if (body && notify) await Notifications.scheduleNotificationAsync({ content: { title: 'Polka.chat', body, data: { screen: 'contacts' } }, trigger: { channelId: CHANNEL } });
}

TaskManager.defineTask(TASK, async () => {
  try {
    await checkChat(AppState.currentState !== 'active');
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch { return BackgroundTask.BackgroundTaskResult.Failed; }
});

export const alertsOn = () => TaskManager.isTaskRegisteredAsync(TASK);
export async function setAlerts(on: boolean): Promise<boolean> {
  if (!on) { await BackgroundTask.unregisterTaskAsync(TASK); return false; }
  if (!(await askForNotifications(CHANNEL, 'Polka.chat'))) return false;
  await checkChat(false).catch(() => {}); // to, co już widać w aplikacji, nie jest nowością
  await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 });
  return true;
}
