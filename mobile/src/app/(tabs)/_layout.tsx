import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { type ColorValue } from 'react-native';
import { useInbox } from '@/lib/inbox';
import { useTheme } from '@/lib/theme';

const icon = (name: ComponentProps<typeof Ionicons>['name']) =>
  function TabIcon({ color, size }: { color: ColorValue | null; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  };

export default function TabsLayout() {
  const c = useTheme();
  const { unread } = useInbox();
  return (
    <Tabs screenOptions={{ headerStyle: { backgroundColor: c.bg }, headerTintColor: c.text, headerShadowVisible: false, sceneStyle: { backgroundColor: c.bg }, tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border }, tabBarActiveTintColor: c.accent, tabBarInactiveTintColor: c.text2 }}>
      <Tabs.Screen name="index" options={{ title: 'Dziś', headerTitle: 'Polka.Search', tabBarIcon: icon('megaphone-outline') }} />
      <Tabs.Screen name="explore" options={{ title: 'Miejsca', tabBarIcon: icon('compass-outline') }} />
      <Tabs.Screen name="favorites" options={{ title: 'Ulubione', tabBarIcon: icon('heart-outline') }} />
      <Tabs.Screen name="points" options={{ title: 'Punkty', tabBarIcon: icon('star-outline') }} />
      <Tabs.Screen name="inbox" options={{ title: 'Skrzynka', tabBarIcon: icon('mail-outline'), tabBarBadge: unread || undefined, tabBarBadgeStyle: { backgroundColor: c.brand, color: '#ffffff' } }} />
    </Tabs>
  );
}
