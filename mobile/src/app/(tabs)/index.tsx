import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import PlaceRow from '@/components/PlaceRow';
import Dots from '@/components/Dots';
import { Button, Heading, T } from '@/components/ui';
import { getBoard, getTemperature, searchPlaces, type Article, type Board, type Coords, type Place } from '@/lib/api';
import { useArea } from '@/lib/area';
import { placeId, usePlaces } from '@/lib/favorites';
import { readJson, writeJson } from '@/lib/storage';
import { useTheme } from '@/lib/theme';

const CACHE = 'board-v1';
interface Saved { at: number; coords: Coords; board: Board }
const QUICK = [['Apteki i lekarze', 'zdrowie'], ['Usługi', 'uslugi'], ['Jedzenie', 'jedzenie'], ['Sklepy', 'sklep'], ['Transport', 'transport']] as const;

const WHITE = { color: '#ffffff' };

export default function Today() {
  const c = useTheme();
  const { coords, notice, locate, setCategory } = useArea();
  const { select } = usePlaces();
  const [board, setBoard] = useState<Board | null>(null);
  const [temp, setTemp] = useState<number | null>(null);
  const [open, setOpen] = useState<Place[]>([]);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    setFailed(false); setTemp(null);
    getTemperature(coords).then(t => { if (id === request.current) setTemp(t); }).catch(() => {});
    searchPlaces(coords, '', 1).then(p => { if (id === request.current) setOpen(p.filter(x => x.isOpen).slice(0, 4)); }).catch(() => {});
    try {
      const b = await getBoard(coords);
      if (id !== request.current) return;
      setBoard(b); setSavedAt(null);
      writeJson(CACHE, { at: Date.now(), coords, board: b } satisfies Saved);
    } catch {
      const old = await readJson<Saved>(CACHE);
      if (id !== request.current) return;
      const usable = old && old.coords.lat === coords.lat && old.coords.lon === coords.lon;
      if (usable) {
        // Bez minionych wydarzeń; te bez godziny zostają do końca dnia
        const events = old.board.events?.filter(e => Date.parse(e.eventDate!.length > 10 ? e.eventDate! : `${e.eventDate}T23:59:59`) > Date.now()) ?? null;
        setBoard({ ...old.board, events }); setSavedAt(old.at);
      } else { setBoard(null); setFailed(true); }
    }
  }, [coords]);
  useEffect(() => { setBoard(null); setOpen([]); load(); }, [load]);

  const now = new Date();
  const empty = board && !board.events?.length && !board.culture.length && !board.news.length;
  const row = { backgroundColor: c.card, borderColor: c.border, borderWidth: c.line, borderStyle: c.lineStyle, borderRadius: c.radius, padding: 14, marginBottom: 8 } as const;

  const links = (title: string, items: Article[]) => items.length > 0 && (
    <View>
      <Heading>{title}</Heading>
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
      <View style={{ backgroundColor: c.brand, padding: 20, gap: 6, overflow: 'hidden' }}>
        <Dots />
        <T bold size={16} style={WHITE}>{now.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })}</T>
        <T size={56} style={[WHITE, { fontWeight: '900', lineHeight: 58, letterSpacing: c.font ? 0 : -2, fontFamily: c.font, textTransform: c.upper ? 'uppercase' : 'none' }]}>{'Co się\ndzieje'}</T>
        <T bold size={16} style={WHITE}>{coords.label}{temp !== null ? ` · ${temp}°C` : ''}</T>
      </View>

      <View style={{ padding: 20, gap: 28 }}>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Button title="Notatki" onPress={() => router.push('/notes')} /></View>
            <View style={{ flex: 1 }}><Button title="Kalendarz" onPress={() => router.push('/calendar')} /></View>
          </View>
          <Button secondary title="Pokaż moją okolicę" onPress={locate} />
        </View>
        {notice && <T>{notice}</T>}
        {failed && <View style={{ gap: 12 }}><T>Nie udało się pobrać informacji.</T><Button title="Spróbuj ponownie" onPress={load} /></View>}
        {!board && !failed && <ActivityIndicator accessibilityLabel="Wczytuję" color={c.text} />}
        {savedAt !== null && <T muted>Brak połączenia. Pokazuję informacje z {new Date(savedAt).toLocaleString('pl-PL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.</T>}
        {empty && <T muted>Nie mamy teraz nic nowego z tej okolicy.</T>}

        {!!board?.events?.length && (
          <View>
            <Heading>Najbliższe wydarzenia</Heading>
            {board.events.slice(0, 8).map((e, i) => {
              const d = new Date(e.eventDate!);
              return (
                <Pressable key={i} accessibilityRole="button" onPress={() => { select(e); router.push('/place'); }} style={[row, { flexDirection: 'row', gap: 16 }]}>
                  <View style={{ width: 52 }}>
                    <T size={30} style={{ fontWeight: '900', lineHeight: 34, fontFamily: c.font, color: c.dots[i % c.dots.length] }}>{d.getDate()}</T>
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
        {open.length > 0 && (
          <View style={{ gap: 10 }}>
            <Heading>Otwarte teraz obok</Heading>
            {open.map(p => <PlaceRow key={placeId(p)} place={p} />)}
          </View>
        )}
        {board && links('Wiadomości', board.news)}
        <View style={{ gap: 10 }}>
          <Heading>Szukasz czegoś?</Heading>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {QUICK.map(([label, id]) => <Button key={id} secondary title={label} onPress={() => { setCategory(id); router.navigate('/explore'); }} />)}
          </View>
        </View>
        <T muted size={12}>Źródła: Ticketmaster, PIK Warszawa, Google News, Open-Meteo</T>
      </View>
    </ScrollView>
  );
}
