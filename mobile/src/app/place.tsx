import { Redirect } from 'expo-router';
import CheckIn from '@/components/CheckIn';
import { Image, Linking, Platform, ScrollView, Share, View } from 'react-native';
import { Button, T } from '@/components/ui';
import { usePlaces } from '@/lib/favorites';
import { useTheme } from '@/lib/theme';

export default function PlaceScreen() {
  const c = useTheme();
  const { selected: p, toggle, isFavorite } = usePlaces();
  if (!p) return <Redirect href="/" />;

  const date = p.eventDate && new Date(p.eventDate).toLocaleString('pl-PL', p.eventDate.length > 10 ? { dateStyle: 'full', timeStyle: 'short' } : { dateStyle: 'full' });
  const query = encodeURIComponent(p.address.startsWith('Brak adresu') ? `${p.name} ${p.lat},${p.lon}` : `${p.name}, ${p.address}`);
  const map = Platform.OS === 'android'
    ? `geo:${p.lat},${p.lon}?q=${p.lat},${p.lon}(${encodeURIComponent(p.name)})`
    : `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      {p.image && <Image source={{ uri: p.image }} style={{ width: '100%', height: 200, borderRadius: 12, backgroundColor: c.border }} />}
      <View style={{ gap: 4 }}>
        <T bold size={24}>{p.name}</T>
        <T muted>{p.category}</T>
      </View>
      {p.isOpen !== undefined && <T bold style={{ color: p.isOpen ? c.open : c.closed }}>{p.isOpen ? 'Otwarte' : 'Zamknięte'}</T>}
      {date ? <T>{date}</T> : <T>{p.hoursToday ?? 'Aktualnych godzin otwarcia nie podano'}</T>}
      <T>{p.address}</T>
      {p.description !== p.category && <T muted>{p.description}</T>}
      <View style={{ gap: 10 }}>
        <CheckIn place={p} />
        {p.lat !== undefined && p.lon !== undefined && <Button title="Pokaż na mapie i wyznacz trasę" onPress={() => Linking.openURL(map)} />}
        {p.phone && <Button secondary title={`Zadzwoń: ${p.phone}`} onPress={() => Linking.openURL(`tel:${p.phone!.replace(/[^\d+]/g, '')}`)} />}
        {p.website && <Button secondary title={p.type === 'Event' ? 'Szczegóły i bilety' : 'Strona internetowa'} onPress={() => Linking.openURL(p.website!)} />}
        {p.type === 'Business' && <Button secondary title="Opinie w Google" onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`)} />}
        <Button secondary title={isFavorite(p) ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'} onPress={() => toggle(p)} />
        <Button secondary title="Udostępnij" onPress={() => Share.share({ message: `${p.name}, ${p.address}` })} />
      </View>
    </ScrollView>
  );
}
