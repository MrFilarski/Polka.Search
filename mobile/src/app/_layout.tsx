import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AreaProvider } from '@/lib/area';
import { PlacesProvider } from '@/lib/favorites';
import { InboxProvider } from '@/lib/inbox';
import { useTheme } from '@/lib/theme';

export default function RootLayout() {
  const c = useTheme();
  return (
    <AreaProvider><PlacesProvider><InboxProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: c.bg }, headerTintColor: c.text, contentStyle: { backgroundColor: c.bg }, headerBackTitle: 'Wróć' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="place" options={{ title: 'Szczegóły' }} />
        <Stack.Screen name="map" options={{ title: 'Mapa' }} />
        <Stack.Screen name="message" options={{ title: 'Wiadomość' }} />
        <Stack.Screen name="scan" options={{ title: 'Panel lokalu' }} />
      </Stack>
    </InboxProvider></PlacesProvider></AreaProvider>
  );
}
