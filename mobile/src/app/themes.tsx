import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import Dots from '@/components/Dots';
import { Button, T } from '@/components/ui';
import { rpc, supabase } from '@/lib/supabase';
import { THEMES, useThemeChoice } from '@/lib/theme';

export default function ThemesScreen() {
  const { theme: c, id, choose } = useThemeChoice();
  const [points, setPoints] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    // Bez kont nie ma jak zbierać punktów, więc wszystkie motywy są otwarte, tak jak na stronie
    if (!supabase) return setPoints(Infinity);
    setFailed(false);
    supabase.auth.getSession().then(({ data }) => data.session ? rpc<number>('my_points') : 0).then(setPoints).catch(() => setFailed(true));
  }, []);
  useFocusEffect(load);

  if (failed) return <View style={{ padding: 16, gap: 12 }}><T>Nie udało się pobrać punktów.</T><Button title="Spróbuj ponownie" onPress={load} /></View>;
  if (points === null) return <ActivityIndicator accessibilityLabel="Wczytuję" style={{ marginTop: 40 }} color={c.text} />;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <T muted>{supabase ? `Masz ${points} pkt. Motywy odblokowują się same, punkty zostają.` : 'Wybierz wygląd wszystkich aplikacji Polka na tym telefonie.'}</T>
      {THEMES.map(t => {
        const locked = points < t.points;
        const active = t.id === id;
        return (
          <Pressable key={t.id} accessibilityRole="button" accessibilityState={{ selected: active, disabled: locked }} disabled={locked} onPress={() => choose(t.id)}
            style={{ borderRadius: 14, borderWidth: 3, borderColor: active ? c.accent : c.border, overflow: 'hidden', backgroundColor: c.card }}>
            <View style={{ height: 96, overflow: 'hidden', backgroundColor: t.colors?.brand ?? '#e8003d', opacity: locked ? 0.45 : 1 }}><Dots themeId={t.id} /></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T bold size={16}>{t.name}</T>
                <T muted size={13}>{t.hint} · {active ? 'wybrany' : locked ? `od ${t.points} pkt, brakuje ${t.points - points}` : 'odblokowany'}</T>
              </View>
              <Ionicons name={locked ? 'lock-closed' : active ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={locked ? c.text2 : c.accent} />
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
