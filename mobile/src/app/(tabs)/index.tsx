import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import PlaceRow from '@/components/PlaceRow';
import { Button, Card, T } from '@/components/ui';
import { CATEGORIES, DEFAULT_COORDS, geocode, getNews, getTemperature, searchPlaces, type Article, type Coords, type Place } from '@/lib/api';
import { placeId } from '@/lib/favorites';
import { useTheme } from '@/lib/theme';

export default function Explore() {
  const c = useTheme();
  const [coords, setCoords] = useState<Coords>(DEFAULT_COORDS);
  const [category, setCategory] = useState('');
  const [address, setAddress] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [news, setNews] = useState<Article[]>([]);
  const [temp, setTemp] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current; // szybkie przełączanie zakładek: liczy się tylko ostatnie zapytanie
    setLoading(true); setFailed(false);
    try {
      const found = await searchPlaces(coords, category);
      if (id === request.current) setPlaces(found);
    } catch {
      if (id === request.current) { setPlaces([]); setFailed(true); }
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [coords, category]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    let current = true;
    setTemp(null);
    getTemperature(coords).then(t => { if (current) setTemp(t); }).catch(() => {});
    getNews(coords.label).then(n => { if (current) setNews(n.slice(0, 5)); }).catch(() => {});
    return () => { current = false; };
  }, [coords]);

  const locate = async () => {
    setNotice(null);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) { setNotice('Brak zgody na lokalizację. Możesz wpisać adres.'); return; }
      const { coords: g } = await Location.getCurrentPositionAsync({});
      setCoords({ lat: g.latitude, lon: g.longitude, label: 'Twoja okolica' });
    } catch { setNotice('Nie udało się ustalić lokalizacji. Wpisz adres.'); }
  };
  const findAddress = async () => {
    if (!address.trim()) return;
    setNotice(null);
    try {
      const hit = await geocode(address.trim());
      if (hit) { setCoords(hit); setAddress(''); } else setNotice('Nie znaleziono tego adresu.');
    } catch { setNotice('Nie udało się wyszukać adresu.'); }
  };

  const shown = openOnly ? places.filter(p => p.isOpen) : places;
  const chip = (label: string, active: boolean, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
      style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 20, borderWidth: 1, borderColor: active ? c.accent : c.border, backgroundColor: active ? c.accent : 'transparent' }}>
      <T size={14} style={{ color: active ? c.onAccent : c.text }}>{label}</T>
    </Pressable>
  );

  return (
    <FlatList
      data={loading ? [] : shown}
      keyExtractor={placeId}
      renderItem={({ item }) => <PlaceRow place={item} />}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={c.text} />}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 4 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput value={address} onChangeText={setAddress} onSubmitEditing={findAddress} returnKeyType="search" placeholder="Miasto lub ulica" placeholderTextColor={c.text2} accessibilityLabel="Adres"
              style={{ flex: 1, minHeight: 48, color: c.text, backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14 }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Użyj GPS" onPress={locate} style={{ width: 48, height: 48, borderRadius: 10, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="locate" size={22} color={c.text} />
            </Pressable>
          </View>
          <T muted size={13}>{coords.label}{temp !== null ? ` · ${temp}°C` : ''}</T>
          {notice && <T size={13} style={{ color: c.closed }}>{notice}</T>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {CATEGORIES.map(([label, id]) => chip(label, id === category, () => setCategory(id)))}
          </ScrollView>
          <View style={{ flexDirection: 'row' }}>{chip('Otwarte teraz', openOnly, () => setOpenOnly(o => !o))}</View>
        </View>
      }
      ListEmptyComponent={
        loading ? <ActivityIndicator style={{ marginTop: 40 }} color={c.text} />
          : failed ? <View style={{ gap: 12, marginTop: 24 }}><T>Nie udało się pobrać miejsc.</T><Button title="Spróbuj ponownie" onPress={load} /></View>
          : <T muted style={{ marginTop: 24 }}>{openOnly ? 'Żadne miejsce z podanymi godzinami nie jest teraz otwarte.' : 'Brak wyników w tej okolicy.'}</T>
      }
      ListFooterComponent={
        <View style={{ gap: 10, marginTop: 16 }}>
          {news.length > 0 && <T bold size={17}>Wiadomości z okolicy</T>}
          {news.map(a => (
            <Pressable key={a.link} accessibilityRole="link" onPress={() => Linking.openURL(a.link)}>
              <Card><T muted size={12}>{a.source}</T><T>{a.title}</T></Card>
            </Pressable>
          ))}
          <T muted size={12}>Dane: © autorzy OpenStreetMap, Wikipedia, Open-Meteo</T>
        </View>
      }
    />
  );
}
