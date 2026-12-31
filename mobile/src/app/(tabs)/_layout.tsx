import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, type ColorValue } from 'react-native';
import AppMenu from '@/components/AppMenu';
import Dots from '@/components/Dots';
import { useChat } from '@/lib/chat';
import { useInbox } from '@/lib/inbox';
import { useTheme } from '@/lib/theme';

type Name = ComponentProps<typeof Ionicons>['name'];
// Aktywna zakładka ma ikonę pełną; w motywach z pełnymi ikonami wszystkie takie są
const icon = (outline: Name, filled: Name, allFilled: boolean) =>
  function TabIcon({ color, size, focused }: { color: ColorValue | null; size: number; focused: boolean }) {
    return <Ionicons name={focused || allFilled ? filled : outline} color={color as string} size={size} />;
  };

export default function TabsLayout() {
  const c = useTheme();
  const { bottom } = useSafeAreaInsets();
  const unread = useInbox().unread + useChat().unread;
  return (
    <Tabs screenOptions={{ headerBackground: () => <View style={{ flex: 1, backgroundColor: c.brand, overflow: 'hidden' }}><Dots /></View>, headerTintColor: '#ffffff', headerTitleStyle: { fontWeight: '700', fontFamily: c.font, textTransform: c.upper ? 'uppercase' : 'none' }, headerShadowVisible: false, headerRight: () => <AppMenu />, sceneStyle: { backgroundColor: 'transparent' }, tabBarBackground: () => <View style={{ flex: 1, backgroundColor: c.card, overflow: 'hidden' }}><Dots opacity={0.12} /></View>, tabBarStyle: { borderTopColor: c.accent, borderTopWidth: 1, height: 62 + bottom, paddingTop: 4, paddingBottom: bottom + 6 }, tabBarLabelStyle: { fontFamily: c.font }, tabBarActiveTintColor: c.accent, tabBarInactiveTintColor: c.text2 }}>
      <Tabs.Screen name="index" options={{ title: 'Dziś', headerTitle: 'Polka.Search', tabBarIcon: icon('megaphone-outline', 'megaphone', c.filledIcons) }} />
      <Tabs.Screen name="explore" options={{ title: 'Miejsca', tabBarIcon: icon('compass-outline', 'compass', c.filledIcons) }} />
      <Tabs.Screen name="favorites" options={{ title: 'Ulubione', tabBarIcon: icon('heart-outline', 'heart', c.filledIcons) }} />
      <Tabs.Screen name="points" options={{ title: 'Punkty', tabBarIcon: icon('star-outline', 'star', c.filledIcons) }} />
      <Tabs.Screen name="contacts" options={{ title: 'Chat', headerTitle: 'Polka.Chat', tabBarIcon: icon('chatbubble-ellipses-outline', 'chatbubble-ellipses', c.filledIcons), tabBarBadge: unread || undefined, tabBarBadgeStyle: { backgroundColor: c.brand, color: '#ffffff' } }} />
    </Tabs>
  );
}
