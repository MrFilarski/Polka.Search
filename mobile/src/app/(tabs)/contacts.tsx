import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, Switch, TextInput, View } from 'react-native';
import Dots from '@/components/Dots';
import { showDay } from '@/components/MonthGrid';
import SignIn from '@/components/SignIn';
import { Button, Card, Heading, T, useInputStyle } from '@/components/ui';
import { useChat, type Contact, type Me, type Status } from '@/lib/chat';
import { useInbox } from '@/lib/inbox';
import { alertsOn, setAlerts } from '@/lib/chat-alerts';
import { useOutings } from '@/lib/outings';
import { errorText, rpc, supabase } from '@/lib/supabase';
import { useTheme, type Theme } from '@/lib/theme';
import { localDay } from '../../../../lib/calendar.ts';

const STATUSES: [Status, string][] = [['available', 'Dostępny'], ['away', 'Zaraz wracam'], ['invisible', 'Niewidoczny']];
const LABEL = { available: 'dostępny', away: 'zaraz wraca', offline: 'niedostępny' };
const color = (c: Theme, s: Contact['status']) => (s === 'available' ? c.open : s === 'away' ? '#fbbf24' : c.text2);

export default function ContactsScreen() {
  const c = useTheme();
  const { signedIn, ready, unread } = useInbox();
  const { me, failed, refresh } = useChat();
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  if (!supabase) return <T muted style={{ padding: 16 }}>Polka.chat pojawi się wkrótce.</T>;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
      {!ready ? <ActivityIndicator accessibilityLabel="Wczytuję" color={c.text} /> : !signedIn ? <SignIn title="Zaloguj się, żeby rozmawiać" /> : (
        <>
          <Pressable accessibilityRole="button" onPress={() => router.push('/inbox')}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Ionicons name="mail" size={24} color={c.accent} />
              <T bold style={{ flex: 1 }}>Wiadomości od Polka.Search</T>
              {unread > 0 && <Badge n={unread} />}
            </Card>
          </Pressable>
          {me ? <Contacts me={me} /> : me === null ? <Join /> : failed
            ? <><T>Nie udało się połączyć z Polka.chat.</T><Button title="Spróbuj ponownie" onPress={refresh} /></>
            : <ActivityIndicator accessibilityLabel="Wczytuję" color={c.text} />}
        </>
      )}
    </ScrollView>
  );
}

function Badge({ n }: { n: number }) {
  const c = useTheme();
  return <View style={{ minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' }}><T bold size={13} style={{ color: '#ffffff' }}>{n}</T></View>;
}

function Join() {
  const { refresh } = useChat();
  const [adult, setAdult] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const join = async () => {
    setMessage(null);
    try { await rpc('chat_join', { p_is_16: adult }); await refresh(); } catch (e) { setMessage(errorText(e)); }
  };
  return (
    <Card style={{ gap: 12 }}>
      <Heading>Polka.chat</Heading>
      <T>Dostaniesz własny numer. Podaj go znajomym, a oni dodadzą Cię do listy. Pisać mogą tylko osoby, których zaproszenie przyjmiesz.</T>
      <T muted size={13}>Treść rozmów jest szyfrowana end-to-end: czytają ją tylko Wasze telefony. Klucz zostaje na tym telefonie, więc po jego zmianie starych wiadomości nie da się odczytać.</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <T style={{ flex: 1 }}>Mam co najmniej 16 lat</T><Switch value={adult} onValueChange={setAdult} accessibilityLabel="Mam co najmniej 16 lat" />
      </View>
      {message && <T>{message}</T>}
      <Button title="Załóż numer" disabled={!adult} onPress={join} />
    </Card>
  );
}

function Alerts() {
  const [on, setOn] = useState<boolean | null>(null);
  const [refused, setRefused] = useState(false);
  useEffect(() => { alertsOn().then(setOn, () => setOn(null)); }, []);
  if (on === null) return null;
  const change = async (next: boolean) => {
    setOn(next);
    const now = await setAlerts(next).catch(() => !next);
    setOn(now); setRefused(next && !now);
  };
  return (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <T bold style={{ flex: 1 }}>Powiadomienia</T><Switch value={on} onValueChange={change} accessibilityLabel="Powiadomienia o wiadomościach" />
      </View>
      <T muted size={13}>{refused ? 'Telefon nie pozwala Polce na powiadomienia. Włącz je w ustawieniach telefonu.' : 'O wiadomościach i zaproszeniach, bez treści i nazwisk. Telefon sprawdza je sam co kilkanaście minut lub rzadziej, bez pośrednictwa Google.'}</T>
    </Card>
  );
}

function Contacts({ me }: { me: Me }) {
  const c = useTheme();
  const input = useInputStyle();
  const { contacts, elsewhere, activate, refresh } = useChat();
  const { outings } = useOutings();
  const today = localDay(new Date());
  const current = outings.filter(o => (o.final ? [o.final] : o.options).some(x => x.date >= today));
  const [description, setDescription] = useState(me.description);
  const [number, setNumber] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<{ number: number; name: string }[] | null>(null);
  useEffect(() => { setDescription(me.description); }, [me.description]);

  const run = async (work: () => Promise<unknown>, done?: string) => {
    setMessage(null);
    try { await work(); if (done) setMessage(done); await refresh(); } catch (e) { setMessage(errorText(e)); }
  };
  const setStatus = (s: Status) => run(() => rpc('chat_set_status', { p_status: s, p_description: description }));
  const invite = () => run(async () => { await rpc('chat_invite', { p_number: Number(number) }); setNumber(''); }, 'Jeśli ten numer istnieje, zaproszenie zostało wysłane.');
  const waiting = contacts.filter(k => k.incoming);
  const friends = contacts.filter(k => !k.incoming);

  return (
    <>
      <View style={{ padding: 18, borderRadius: c.radius, overflow: 'hidden', backgroundColor: c.brand, gap: 4 }}>
        <Dots />
        <T bold size={14} style={{ color: '#ffffff' }}>Twój numer</T>
        <T bold size={38} selectable style={{ color: '#ffffff', fontFamily: c.font, letterSpacing: 2 }}>{me.number}</T>
      </View>
      <Button secondary title="Wyślij numer znajomemu" onPress={() => Share.share({ message: `Mój numer w Polka.chat: ${me.number}` })} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {STATUSES.map(([id, label]) => (
          <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: me.status === id }} onPress={() => setStatus(id)}
            style={{ minHeight: 44, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: c.control, borderWidth: Math.max(1, c.line), borderColor: me.status === id ? c.accent : c.border, backgroundColor: c.card }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color(c, id === 'invisible' ? 'offline' : id) }} /><T size={14}>{label}</T>
          </Pressable>
        ))}
      </View>
      <TextInput style={input} value={description} onChangeText={setDescription} onEndEditing={() => { if (description !== me.description) setStatus(me.status); }} maxLength={70} returnKeyType="done"
        placeholder="Twój opis, np. na spacerze" placeholderTextColor={c.text2} accessibilityLabel="Opis" />

      {!elsewhere && <Alerts />}
      {elsewhere && (
        <Card style={{ gap: 10 }}>
          <T bold>Rozmowy działają na innym telefonie</T>
          <T>Możesz przenieść je tutaj. Dotychczasowych wiadomości ten telefon nie odczyta, a znajomi zobaczą, że zmienił się Twój klucz.</T>
          <Button title="Używaj czatu tutaj" onPress={() => run(activate)} />
        </Card>
      )}
      {message && <T>{message}</T>}
      {waiting.length > 0 && <Heading size={18}>Zaproszenia</Heading>}
      {waiting.map(k => (
        <Card key={k.number} style={{ gap: 10 }}>
          <T bold>{k.name} <T muted>({k.number})</T></T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button title="Przyjmij" onPress={() => run(() => rpc('chat_respond', { p_number: k.number, p_accept: true }))} />
            <Button secondary title="Odrzuć" onPress={() => run(() => rpc('chat_respond', { p_number: k.number, p_accept: false }))} />
            <Button secondary title="Zablokuj" onPress={() => run(() => rpc('chat_block', { p_number: k.number }), 'Zablokowano.')} />
          </View>
        </Card>
      ))}

      {friends.length > 0 && !elsewhere && (
        <>
          <Heading size={18}>Wspólne wyjścia</Heading>
          {current.map(o => (
            <Pressable key={o.key} accessibilityRole="button" onPress={() => router.push({ pathname: '/outing', params: { key: o.key } })}>
              <Card>
                <T bold>{o.title}</T>
                <T muted size={13}>{o.final ? `Ustalone: ${o.final.name}, ${showDay(o.final.date, { day: 'numeric', month: 'long' })}${o.final.start ? `, ${o.final.start}` : ''}`
                  : o.organizer === null ? `Odpowiedzi: ${o.guests.filter(g => g.yes).length} z ${o.guests.length}` : o.myVote ? 'Czeka na wybór terminu' : 'Czeka na Twój głos'}</T>
              </Card>
            </Pressable>
          ))}
          <Button title="Zaplanuj wyjście" onPress={() => router.push('/outing-new')} />
        </>
      )}

      <Heading size={18}>Kontakty</Heading>
      {friends.length === 0 && <T muted>Lista jest pusta. Dodaj kogoś po numerze.</T>}
      {friends.map(k => (
        <Pressable key={k.number} accessibilityRole="button" accessibilityLabel={`${k.name}, ${LABEL[k.status]}${k.unread ? `, nieprzeczytane: ${k.unread}` : ''}`} onPress={() => router.push({ pathname: '/chat', params: { number: String(k.number) } })}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: k.status === 'offline' ? 'transparent' : color(c, k.status), borderWidth: 3, borderColor: color(c, k.status) }} />
            <View style={{ flex: 1, gap: 2 }}>
              <T bold>{k.name}{k.title ? <T muted size={13}> · {k.title}</T> : null}</T>
              <T muted size={13} numberOfLines={1}>{k.description || LABEL[k.status]}</T>
              {k.keyChanged ? <T size={14} bold>Klucz tej osoby się zmienił</T> : k.last && <T size={14} bold={k.unread > 0} numberOfLines={1}>{k.last}</T>}
            </View>
            {k.unread > 0 && <Badge n={k.unread} />}
          </Card>
        </Pressable>
      ))}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput style={[input, { flex: 1 }]} value={number} onChangeText={t => setNumber(t.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={7} placeholder="Numer znajomego" placeholderTextColor={c.text2} accessibilityLabel="Numer znajomego" />
        <Button title="Dodaj" disabled={number.length < 6} onPress={invite} />
      </View>

      <Button secondary title={blocked ? 'Ukryj zablokowanych' : 'Zablokowane osoby'} onPress={() => { if (blocked) setBlocked(null); else rpc<{ number: number; name: string }[]>('chat_blocked').then(setBlocked).catch(e => setMessage(errorText(e))); }} />
      {blocked?.length === 0 && <T muted>Nikogo nie blokujesz.</T>}
      {blocked?.map(b => (
        <Card key={b.number} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T style={{ flex: 1 }}>{b.name} ({b.number})</T>
          <Button secondary title="Odblokuj" onPress={() => run(async () => { await rpc('chat_unblock', { p_number: b.number }); setBlocked(blocked.filter(x => x.number !== b.number)); })} />
        </Card>
      ))}
    </>
  );
}
