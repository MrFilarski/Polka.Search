import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Button, T } from '@/components/ui';
import { rpc } from '@/lib/supabase';
import { THEMES, useThemeChoice } from '@/lib/theme';

export default function ThemesScreen() {
  const { theme: c, id, choose } = useThemeChoice();
  const [points, setPoints] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => { setFailed(false); rpc<number>('my_points').then(setPoints).catch(() => setFailed(true)); }, []);
  useFocusEffect(load);

  if (failed) return <View style={{ padding: 16, gap: 12 }}><T>Nie udało się pobrać punktów.</T><Button title="Spróbuj ponownie" onPress={load} /></View>;
  if (points === null) return <ActivityIndicator style={{ marginTop: 40 }} color={c.text} />;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <T muted>Masz {points} pkt. Motywy odblokowują się same, punkty zostają.</T>
      {THEMES.map(t => {
        const locked = points < t.points;
        const active = t.id === id;
        const p = t.colors;
        return (
          <Pressable key={t.id} accessibilityRole="button" accessibilityState={{ selected: active, disabled: locked }} disabled={locked} onPress={() => choose(t.id)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 12, borderWidth: 2, borderColor: active ? c.accent : c.border, backgroundColor: c.card }}>
            <View style={{ flexDirection: 'row', borderRadius: 8, overflow: 'hidden', opacity: locked ? 0.5 : 1 }}>
              {[p?.brand ?? '#e8003d', p?.accent ?? '#ffffff', p?.bg ?? '#0f0f0f'].map(color => <View key={color} style={{ width: 22, height: 44, backgroundColor: color }} />)}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T bold size={16}>{t.name}</T>
              <T muted size={13}>{active ? 'Wybrany' : locked ? `Od ${t.points} pkt, brakuje ${t.points - points}` : 'Odblokowany'}</T>
            </View>
            <Ionicons name={locked ? 'lock-closed' : active ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={locked ? c.text2 : c.accent} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
