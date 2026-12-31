import { useLastNotificationResponse } from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { AreaProvider } from '@/lib/area';
import AppMenu from '@/components/AppMenu';
import Dots from '@/components/Dots';
import { Backdrop } from '@/components/ui';
import { PlacesProvider } from '@/lib/favorites';
import { ChatProvider } from '@/lib/chat';
import { InboxProvider } from '@/lib/inbox';
import { OutingsProvider } from '@/lib/outings';
import { PrivateProvider } from '@/lib/private';
import { ThemeProvider, useTheme } from '@/lib/theme';

export default function RootLayout() {
  return <ThemeProvider><Screens /></ThemeProvider>;
}

function Screens() {
  const c = useTheme();
  const tapped = useLastNotificationResponse();
  useEffect(() => {
    const screen = tapped?.notification.request.content.data?.screen;
    if (screen === 'calendar') router.push('/calendar');
    if (screen === 'contacts') router.navigate('/contacts');
  }, [tapped]);
  return (
    <AreaProvider><PlacesProvider><InboxProvider><ChatProvider><OutingsProvider><PrivateProvider>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <Stack screenLayout={({ children }) => <Backdrop>{children}</Backdrop>} screenOptions={{ headerBackground: () => <View style={{ flex: 1, backgroundColor: c.brand, overflow: 'hidden' }}><Dots /></View>, headerTintColor: '#ffffff', headerTitleStyle: { fontWeight: '700', fontFamily: c.font }, contentStyle: { backgroundColor: c.bg }, headerBackTitle: 'Wróć' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="place" options={{ title: 'Szczegóły' }} />
        <Stack.Screen name="map" options={{ title: 'Mapa' }} />
        <Stack.Screen name="inbox" options={{ title: 'Skrzynka' }} />
        <Stack.Screen name="chat" options={{ title: 'Rozmowa' }} />
        <Stack.Screen name="message" options={{ title: 'Wiadomość' }} />
        <Stack.Screen name="titles" options={{ title: 'Tytuły' }} />
        <Stack.Screen name="themes" options={{ title: 'Motywy' }} />
        <Stack.Screen name="notes" options={{ title: 'Polka.Notes', headerRight: () => <AppMenu /> }} />
        <Stack.Screen name="note" options={{ title: 'Notatka' }} />
        <Stack.Screen name="calendar" options={{ title: 'Polka.Calendar', headerRight: () => <AppMenu /> }} />
        <Stack.Screen name="event" options={{ title: 'Wydarzenie' }} />
        <Stack.Screen name="private" options={{ title: 'Kopia i ustawienia' }} />
        <Stack.Screen name="outing" options={{ title: 'Wspólne wyjście' }} />
        <Stack.Screen name="outing-new" options={{ title: 'Zaplanuj wyjście' }} />
        <Stack.Screen name="scan" options={{ title: 'Panel lokalu' }} />
      </Stack>
    </PrivateProvider></OutingsProvider></ChatProvider></InboxProvider></PlacesProvider></AreaProvider>
  );
}
