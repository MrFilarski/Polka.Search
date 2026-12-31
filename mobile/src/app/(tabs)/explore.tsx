import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import PlaceRow from '@/components/PlaceRow';
import { Button, T } from '@/components/ui';
import { CATEGORIES, searchPlaces, type Place } from '@/lib/api';
import { RADII, useArea } from '@/lib/area';
import { placeId, usePlaces } from '@/lib/favorites';
import { useTheme } from '@/lib/theme';

export default function Explore() {
  const c = useTheme();
  const { coords, radius, category, notice, setCategory, setRadius, locate, findAddress } = useArea();
  const { setOnMap } = usePlaces();
  const [address, setAddress] = useState('');
  const [name, setName] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current; // szybkie przełączanie zakładek: liczy się tylko ostatnie zapytanie
    setLoading(true); setFailed(false);
    try {
      const found = await searchPlaces(coords, category, radius);
      if (id === request.current) setPlaces(found);
    } catch {
      if (id === request.current) { setPlaces([]); setFailed(true); }
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [coords, category, radius]);

  useEffect(() => { load(); }, [load]);
  const submit = async () => { if (address.trim() && await findAddress(address.trim())) setAddress(''); };

  const phrase = name.trim().toLowerCase();
  const shown = places.filter(p => (!openOnly || p.isOpen) && (!phrase || p.name.toLowerCase().includes(phrase)));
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
            <TextInput value={address} onChangeText={setAddress} onSubmitEditing={submit} returnKeyType="search" placeholder="Miasto lub ulica" placeholderTextColor={c.text2} accessibilityLabel="Adres"
              style={{ flex: 1, minHeight: 48, color: c.text, backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14 }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Użyj GPS" onPress={locate} style={{ width: 48, height: 48, borderRadius: 10, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="locate" size={22} color={c.text} />
            </Pressable>
          </View>
          <T muted size={13}>{CATEGORIES.find(([, id]) => id === category)?.[0]} · {coords.label}</T>
          {notice && <T size={13} style={{ color: c.closed }}>{notice}</T>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {CATEGORIES.map(([label, id]) => chip(label, id === category, () => setCategory(id)))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {chip('Otwarte teraz', openOnly, () => setOpenOnly(o => !o))}
            {RADII.map(r => chip(`${String(r).replace('.', ',')} km`, r === radius, () => setRadius(r)))}
          </ScrollView>
          <TextInput value={name} onChangeText={setName} placeholder="Szukaj po nazwie" placeholderTextColor={c.text2} accessibilityLabel="Szukaj po nazwie"
            style={{ minHeight: 44, color: c.text, borderColor: c.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14 }} />
          {!loading && shown.length > 0 && <Button secondary title={`Pokaż na mapie (${shown.length})`} onPress={() => { setOnMap(shown); router.push('/map'); }} />}
        </View>
      }
      ListEmptyComponent={
        loading ? <ActivityIndicator style={{ marginTop: 40 }} color={c.text} />
          : failed ? <View style={{ gap: 12, marginTop: 24 }}><T>Nie udało się pobrać miejsc.</T><Button title="Spróbuj ponownie" onPress={load} /></View>
          : <T muted style={{ marginTop: 24 }}>{openOnly ? 'Żadne miejsce z podanymi godzinami nie jest teraz otwarte.' : 'Brak wyników. Zwiększ promień albo zmień kategorię.'}</T>
      }
      ListFooterComponent={<T muted size={12} style={{ marginTop: 16 }}>Dane: © autorzy OpenStreetMap, Wikipedia</T>}
    />
  );
}
