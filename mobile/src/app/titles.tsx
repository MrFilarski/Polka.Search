import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Button, DotProgress, T } from '@/components/ui';
import { errorText, rpc, supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

interface Title { code: string; name: string; hint: string; progress: number; goal: number }

export default function TitlesScreen() {
  const c = useTheme();
  const [titles, setTitles] = useState<Title[] | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setMessage(null);
    try {
      const [list, profile] = await Promise.all([rpc<Title[]>('my_titles'), supabase!.from('profiles').select('title').maybeSingle()]);
      setTitles(list); setCurrent(profile.data?.title ?? null);
    } catch (e) { setMessage(errorText(e)); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const choose = async (t: Title) => {
    const remove = current === t.name;
    setMessage(null);
    try { await rpc('set_title', { p_code: remove ? null : t.code }); setCurrent(remove ? null : t.name); }
    catch (e) { setMessage(errorText(e)); }
  };

  if (!titles) return message
    ? <View style={{ padding: 16, gap: 12 }}><T>{message}</T><Button title="Spróbuj ponownie" onPress={load} /></View>
    : <ActivityIndicator accessibilityLabel="Wczytuję" style={{ marginTop: 40 }} color={c.text} />;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <T muted>Wybierz zdobyty tytuł, a pokaże się na Twoim profilu i w rankingu. Dotknij go ponownie, żeby go zdjąć.</T>
      {message && <T>{message}</T>}
      {titles.map(t => {
        const locked = t.progress < t.goal;
        const active = t.name === current;
        return (
          <Pressable key={t.code} accessibilityRole="button" accessibilityState={{ selected: active, disabled: locked }} disabled={locked} onPress={() => choose(t)}
            style={{ gap: 10, padding: 16, borderRadius: c.radius, borderWidth: Math.max(2, c.line), borderStyle: locked ? c.lineStyle : 'solid', borderColor: active ? c.accent : c.border, backgroundColor: c.card }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T bold size={18} muted={locked} style={{ fontFamily: c.font }}>{t.name}</T>
                <T muted size={13}>{t.hint} · {active ? 'na profilu' : locked ? `${t.progress} z ${t.goal}` : 'zdobyty'}</T>
              </View>
              <Ionicons name={locked ? 'lock-closed' : active ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={locked ? c.text2 : c.accent} />
            </View>
            {locked && <DotProgress value={t.progress / t.goal} label={`${t.progress} z ${t.goal}`} />}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
