import { router, usePathname } from 'expo-router';
import { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APPS, type AppId } from '../../../lib/apps.ts';
import { useTheme } from '@/lib/theme';
import AppIcon from './AppIcon';
import { T } from './ui';

const OPEN: Record<AppId, () => void> = {
  search: () => router.navigate('/'),
  notes: () => router.navigate('/notes'),
  calendar: () => router.navigate('/calendar'),
  // Pliki są na razie tylko w przeglądarce, z własnym hasłem
  drive: () => Linking.openURL('https://polka-search.vercel.app/drive'),
  chat: () => router.navigate('/contacts'),
};
const current = (path: string): AppId => path === '/notes' ? 'notes' : path === '/calendar' ? 'calendar' : path === '/contacts' ? 'chat' : 'search';

// To samo menu co na stronie (components/AppMenu.tsx)
export default function AppMenu() {
  const c = useTheme();
  const { top } = useSafeAreaInsets();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const go = (action: () => void) => { setOpen(false); action(); };
  const row = { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderRadius: Math.min(c.radius, 14), justifyContent: 'center' } as const;

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Aplikacje Polka" accessibilityState={{ expanded: open }} onPress={() => setOpen(true)}
        style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ gap: 3 }}>
          {[0, 1, 2].map(y => (
            <View key={y} style={{ flexDirection: 'row', gap: 3 }}>
              {[0, 1, 2].map(x => <View key={x} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#ffffff' }} />)}
            </View>
          ))}
        </View>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable accessibilityRole="button" accessibilityLabel="Zamknij menu" onPress={() => setOpen(false)} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.5)' }} />
        <ScrollView accessibilityViewIsModal style={{ position: 'absolute', top: top + 56, right: 12, width: 270, maxHeight: '80%', backgroundColor: c.bg, borderColor: c.border, borderWidth: Math.max(1, c.line), borderRadius: c.radius }} contentContainerStyle={{ padding: 8 }}>
          {APPS.map(a => {
            const active = current(path) === a.id;
            return (
              <Pressable key={a.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => go(OPEN[a.id])} style={[row, { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 12 }, active && { backgroundColor: c.card }]}>
                <AppIcon id={a.id} />
                <View style={{ flex: 1 }}>
                  <T bold size={16}>Polka<T bold muted size={16}>.{a.name}</T></T>
                  <T muted size={13}>{a.text}{a.id === 'drive' && ', w przeglądarce'}</T>
                </View>
              </Pressable>
            );
          })}
          <View style={{ height: 1, backgroundColor: c.border, marginVertical: 6 }} />
          <Pressable accessibilityRole="button" onPress={() => go(() => router.navigate('/themes'))} style={row}><T>Motywy</T></Pressable>
          <Pressable accessibilityRole="link" onPress={() => go(() => Linking.openURL('https://polka-search.vercel.app/prywatnosc'))} style={row}><T muted>Prywatność</T></Pressable>
        </ScrollView>
      </Modal>
    </>
  );
}
