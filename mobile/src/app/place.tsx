import { Redirect, router } from 'expo-router';
import CheckIn from '@/components/CheckIn';
import { Image, Linking, Platform, ScrollView, Share, View } from 'react-native';
import Dots from '@/components/Dots';
import { Button, T } from '@/components/ui';
import { useChat } from '@/lib/chat';
import { usePlaces } from '@/lib/favorites';
import { useTheme } from '@/lib/theme';
import { packParam } from '@/lib/vault';
import { calendarLink } from '../../../lib/calendar.ts';

export default function PlaceScreen() {
  const c = useTheme();
  const { me } = useChat();
  const { selected: p, toggle, isFavorite } = usePlaces();
  if (!p) return <Redirect href="/" />;

  const date = p.eventDate && new Date(p.eventDate).toLocaleString('pl-PL', p.eventDate.length > 10 ? { dateStyle: 'full', timeStyle: 'short' } : { dateStyle: 'full' });
  const query = encodeURIComponent(p.address.startsWith('Brak adresu') ? `${p.name} ${p.lat},${p.lon}` : `${p.name}, ${p.address}`);
  const map = Platform.OS === 'android'
    ? `geo:${p.lat},${p.lon}?q=${p.lat},${p.lon}(${encodeURIComponent(p.name)})`
    : `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`;

  const calendar = () => {
    const day = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const start = p.eventDate!.length > 10 ? new Date(p.eventDate!) : new Date(`${p.eventDate}T00:00:00`);
    const utc = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
    // Źródło nie podaje końca, więc wpisujemy 2 godziny albo cały dzień
    const dates = p.eventDate!.length > 10
      ? `${utc(start)}/${utc(new Date(start.getTime() + 2 * 3600_000))}`
      : `${day(start)}/${day(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1))}`;
    const q = new URLSearchParams({ action: 'TEMPLATE', text: p.name, dates, location: p.address, details: p.website ?? '' });
    Linking.openURL(`https://calendar.google.com/calendar/render?${q}`);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      {p.image && <Image source={{ uri: p.image }} style={{ width: '100%', height: 200, borderRadius: c.radius, backgroundColor: c.border }} />}
      <View style={{ gap: 4, padding: 18, borderRadius: c.radius, overflow: 'hidden', backgroundColor: c.brand }}>
        <Dots />
        <T bold size={24} style={{ color: '#ffffff', fontFamily: c.font }}>{p.name}</T>
        <T bold style={{ color: '#ffffff' }}>{p.category}</T>
      </View>
      {p.isOpen !== undefined && <T bold style={{ color: p.isOpen ? c.open : c.closed }}>{p.isOpen ? 'Otwarte' : 'Zamknięte'}</T>}
      {date ? <T>{date}</T> : <T>{p.hoursToday ?? 'Aktualnych godzin otwarcia nie podano'}</T>}
      <T>{p.address}</T>
      {p.description !== p.category && <T muted>{p.description}</T>}
      <View style={{ gap: 10 }}>
        <CheckIn place={p} />
        {p.lat !== undefined && p.lon !== undefined && <Button title="Pokaż na mapie i wyznacz trasę" onPress={() => Linking.openURL(map)} />}
        {me && <Button title="Zaproponuj znajomym" onPress={() => router.push({ pathname: '/outing-new', params: { place: '1' } })} />}
        {p.eventDate && <Button title="Dodaj do Polka.Calendar" onPress={() => { const link = calendarLink(p); router.push({ pathname: '/event', params: { add: packParam(link.slice(link.indexOf('#'))) } }); }} />}
        {p.eventDate && <Button secondary title="Dodaj do Kalendarza Google" onPress={calendar} />}
        {p.phone && <Button secondary title={`Zadzwoń: ${p.phone}`} onPress={() => Linking.openURL(`tel:${p.phone!.replace(/[^\d+]/g, '')}`)} />}
        {p.website && <Button secondary title={p.type === 'Event' ? 'Szczegóły i bilety' : 'Strona internetowa'} onPress={() => Linking.openURL(p.website!)} />}
        {p.type === 'Business' && <Button secondary title="Opinie w Google" onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`)} />}
        <Button secondary title={isFavorite(p) ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'} onPress={() => toggle(p)} />
        <Button secondary title="Udostępnij" onPress={() => Share.share({ message: `${p.name}, ${p.address}` })} />
      </View>
    </ScrollView>
  );
}
