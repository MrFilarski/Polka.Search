import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Button, T } from '@/components/ui';
import { getBoard, getTemperature, type Article, type Board } from '@/lib/api';
import { useArea } from '@/lib/area';
import { usePlaces } from '@/lib/favorites';
import { useTheme } from '@/lib/theme';

const WHITE = { color: '#ffffff' };

export default function Today() {
  const c = useTheme();
  const { coords, notice, locate } = useArea();
  const { select } = usePlaces();
  const [board, setBoard] = useState<Board | null>(null);
  const [temp, setTemp] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    setFailed(false); setTemp(null);
    getTemperature(coords).then(t => { if (id === request.current) setTemp(t); }).catch(() => {});
    try {
      const b = await getBoard(coords);
      if (id === request.current) setBoard(b);
    } catch { if (id === request.current) { setBoard(null); setFailed(true); } }
  }, [coords]);
  useEffect(() => { setBoard(null); load(); }, [load]);

  const now = new Date();
  const empty = board && !board.events?.length && !board.culture.length && !board.news.length;
  const row = { borderTopWidth: 1, borderTopColor: c.border, paddingVertical: 14 } as const;

  const links = (title: string, items: Article[]) => items.length > 0 && (
    <View>
      <T bold size={22} style={{ marginBottom: 10 }}>{title}</T>
      {items.slice(0, 6).map(a => (
        <Pressable key={a.link} accessibilityRole="link" onPress={() => Linking.openURL(a.link)} style={row}>
          <T size={16}>{a.title}</T>
          <T muted size={12} style={{ marginTop: 4 }}>{a.source}</T>
        </Pressable>
      ))}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={c.text} />}>
      <View style={{ backgroundColor: c.brand, padding: 20, gap: 6 }}>
        <T bold size={16} style={WHITE}>{now.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })}</T>
        <T size={56} style={[WHITE, { fontWeight: '900', lineHeight: 56, letterSpacing: -2 }]}>{'Co się\ndzieje'}</T>
        <T bold size={16} style={WHITE}>{coords.label}{temp !== null ? ` · ${temp}°C` : ''}</T>
      </View>

      <View style={{ padding: 20, gap: 28 }}>
        <Button secondary title="Pokaż moją okolicę" onPress={locate} />
        {notice && <T>{notice}</T>}
        {failed && <View style={{ gap: 12 }}><T>Nie udało się pobrać informacji.</T><Button title="Spróbuj ponownie" onPress={load} /></View>}
        {!board && !failed && <ActivityIndicator color={c.text} />}
        {empty && <T muted>Nie mamy teraz nic nowego z tej okolicy.</T>}

        {!!board?.events?.length && (
          <View>
            <T bold size={22} style={{ marginBottom: 10 }}>Najbliższe wydarzenia</T>
            {board.events.slice(0, 8).map((e, i) => {
              const d = new Date(e.eventDate!);
              return (
                <Pressable key={i} accessibilityRole="button" onPress={() => { select(e); router.push('/place'); }} style={[row, { flexDirection: 'row', gap: 16 }]}>
                  <View style={{ width: 52 }}>
                    <T size={30} style={{ fontWeight: '900', lineHeight: 32 }}>{d.getDate()}</T>
                    <T muted size={13}>{d.toLocaleDateString('pl-PL', { month: 'short' })}</T>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T bold size={17}>{e.name}</T>
                    <T muted size={13}>{e.eventDate!.length > 10 ? `${d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })} · ` : ''}{e.address} · {e.distance.toFixed(1)} km</T>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
        {board && links('Kultura w Warszawie', board.culture)}
        {board && links('Wiadomości', board.news)}
        <T muted size={12}>Źródła: Ticketmaster, PIK Warszawa, Google News, Open-Meteo</T>
      </View>
    </ScrollView>
  );
}
