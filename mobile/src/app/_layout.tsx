import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AreaProvider } from '@/lib/area';
import { Backdrop } from '@/components/ui';
import { PlacesProvider } from '@/lib/favorites';
import { ChatProvider } from '@/lib/chat';
import { InboxProvider } from '@/lib/inbox';
import { ThemeProvider, useTheme } from '@/lib/theme';

export default function RootLayout() {
  return <ThemeProvider><Screens /></ThemeProvider>;
}

function Screens() {
  const c = useTheme();
  return (
    <AreaProvider><PlacesProvider><InboxProvider><ChatProvider>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <Stack screenLayout={({ children }) => <Backdrop>{children}</Backdrop>} screenOptions={{ headerStyle: { backgroundColor: c.brand }, headerTintColor: '#ffffff', headerTitleStyle: { fontFamily: c.font }, contentStyle: { backgroundColor: c.bg }, headerBackTitle: 'Wróć' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="place" options={{ title: 'Szczegóły' }} />
        <Stack.Screen name="map" options={{ title: 'Mapa' }} />
        <Stack.Screen name="inbox" options={{ title: 'Skrzynka' }} />
        <Stack.Screen name="chat" options={{ title: 'Rozmowa' }} />
        <Stack.Screen name="message" options={{ title: 'Wiadomość' }} />
        <Stack.Screen name="titles" options={{ title: 'Tytuły' }} />
        <Stack.Screen name="themes" options={{ title: 'Motywy' }} />
        <Stack.Screen name="scan" options={{ title: 'Panel lokalu' }} />
      </Stack>
    </ChatProvider></InboxProvider></PlacesProvider></AreaProvider>
  );
}
