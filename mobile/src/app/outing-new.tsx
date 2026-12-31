import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, TextInput, View } from 'react-native';
import { Chips, DayField, parseTime, TimeField } from '@/components/fields';
import { Button, Card, Heading, T, useInputStyle } from '@/components/ui';
import type { Place } from '@/lib/api';
import { useChat, type Contact } from '@/lib/chat';
import { usePlaces } from '@/lib/favorites';
import { useOutings } from '@/lib/outings';
import { LIMITS, MAX_GUESTS, MAX_OPTIONS, type Option } from '@/lib/outings-plan';
import { useTheme } from '@/lib/theme';
import { addDays, localDay } from '../../../lib/calendar.ts';

function fromPlace(p: Place, date: string, start: string): Option {
  const at = p.eventDate ? new Date(p.eventDate) : null;
  const timed = at && p.eventDate!.length > 10;
  return {
    name: p.name.slice(0, LIMITS.name), address: p.address.startsWith('Brak adresu') ? '' : p.address.slice(0, LIMITS.address),
    date: timed ? localDay(at) : p.eventDate ?? date, start: timed ? at.toTimeString().slice(0, 5) : at ? '' : start,
  };
}

export default function NewOutingScreen() {
  const c = useTheme();
  const input = useInputStyle();
  const { contacts, elsewhere } = useChat();
  const { selected, favorites } = usePlaces();
  const { tell } = useOutings();
  const usePlace = useLocalSearchParams<{ place?: string }>().place === '1';
  const [id] = useState(() => Crypto.randomUUID());
  const [title, setTitle] = useState('');
  const [options, setOptions] = useState<Option[]>(() => {
    const date = addDays(localDay(new Date()), 1);
    return [usePlace && selected ? fromPlace(selected, date, '18:00') : { name: '', address: '', date, start: '18:00' }];
  });
  const [guests, setGuests] = useState<number[]>([]);
  const [sent, setSent] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const friends = contacts.filter(k => !k.incoming && k.public_key && !k.keyChanged);
  const set = (i: number, patch: Partial<Option>) => setOptions(all => all.map((o, n) => (n === i ? { ...o, ...patch } : o)));

  const submit = async () => {
    const ready = options.map(o => ({ ...o, name: o.name.trim(), address: o.address.trim(), start: parseTime(o.start) }));
    if (ready.some(o => !o.name)) { setMessage('Wpisz nazwę każdego miejsca.'); return; }
    if (ready.some(o => o.start === null)) { setMessage('Wpisz godzinę, np. 18:30.'); return; }
    if (!guests.length) { setMessage('Wybierz, kogo zapraszasz.'); return; }
    setBusy(true); setMessage(null);
    const to = guests.filter(g => !sent.includes(g)).map(g => friends.find(f => f.number === g)).filter((f): f is Contact => !!f);
    const missed = await tell(to, { t: 'plan', id, title: title.trim() || 'Wspólne wyjście', options: ready as Option[], people: guests.length });
    setBusy(false);
    if (!missed.length) { router.replace({ pathname: '/outing', params: { key: `me-${id}` } }); return; }
    setSent([...sent, ...to.filter(f => !missed.includes(f)).map(f => f.number)]);
    setMessage(`Nie udało się wysłać do: ${missed.map(f => f.name).join(', ')}. Spróbuj ponownie za chwilę.`);
  };

  if (elsewhere || !friends.length) return (
    <View style={{ padding: 16 }}><Card style={{ gap: 12 }}>
      <T>{elsewhere ? 'Czat działa teraz na innym telefonie. Przenieś go tutaj, żeby zapraszać znajomych.' : 'Najpierw dodaj znajomych w Polka.Chat. To oni dostaną zaproszenie.'}</T>
      <Button title="Otwórz kontakty" onPress={() => router.navigate('/contacts')} />
    </Card></View>
  );
  const locked = sent.length > 0; // część osób ma już tę propozycję, więc nie może się zmienić
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        {!locked && (
          <>
            <TextInput style={input} value={title} onChangeText={setTitle} maxLength={LIMITS.title} placeholder="Tytuł, np. Kolacja w piątek" placeholderTextColor={c.text2} accessibilityLabel="Tytuł" />
            {options.map((o, i) => (
              <Card key={i} style={{ gap: 12 }}>
                <Heading size={18}>Propozycja {i + 1}</Heading>
                <TextInput style={input} value={o.name} onChangeText={name => set(i, { name })} maxLength={LIMITS.name} placeholder="Nazwa miejsca" placeholderTextColor={c.text2} accessibilityLabel={`Miejsce ${i + 1}`} />
                {!o.name && favorites.length > 0 && <Chips options={favorites.slice(0, 6).map(p => [p, p.name])} selected={() => false} onPress={p => set(i, fromPlace(p, o.date, o.start))} />}
                <TextInput style={input} value={o.address} onChangeText={address => set(i, { address })} maxLength={LIMITS.address} placeholder="Adres (opcjonalnie)" placeholderTextColor={c.text2} accessibilityLabel={`Adres ${i + 1}`} />
                <DayField label="Data" value={o.date} min={localDay(new Date())} onChange={date => set(i, { date })} />
                <View style={{ flexDirection: 'row' }}><TimeField label="Godzina" value={o.start} onChange={start => set(i, { start })} /></View>
                {options.length > 1 && <Button secondary title="Usuń propozycję" onPress={() => setOptions(options.filter((_, n) => n !== i))} />}
              </Card>
            ))}
            {options.length < MAX_OPTIONS && <Button secondary title="Dodaj kolejną propozycję" onPress={() => setOptions([...options, { ...options[options.length - 1], name: '', address: '' }])} />}
            <Heading size={18}>Kogo zapraszasz?</Heading>
            <Chips options={friends.map(f => [f.number, f.name])} selected={n => guests.includes(n)} onPress={n => setGuests(guests.includes(n) ? guests.filter(g => g !== n) : guests.length < MAX_GUESTS ? [...guests, n] : guests)} />
            <T muted size={13}>Najwyżej {MAX_GUESTS} osób. Każdy zobaczy, ile osób zapraszasz, ale nie kto to jest.</T>
          </>
        )}
        {message && <T bold>{message}</T>}
        <Button title={busy ? 'Wysyłam…' : locked ? 'Spróbuj ponownie' : 'Wyślij propozycje'} disabled={busy} onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
