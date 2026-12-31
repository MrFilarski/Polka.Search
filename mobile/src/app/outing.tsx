import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Chips } from '@/components/fields';
import { showDay } from '@/components/MonthGrid';
import { Button, Card, Heading, T } from '@/components/ui';
import { useChat, type Contact } from '@/lib/chat';
import { useOutings } from '@/lib/outings';
import type { Message, Option, Outing } from '@/lib/outings-plan';
import { packParam } from '@/lib/vault';
import { calendarLink } from '../../../lib/calendar.ts';

export const when = (o: Option) => `${showDay(o.date, { weekday: 'long', day: 'numeric', month: 'long' })}${o.start ? `, ${o.start}` : ''}`;

export default function OutingScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { outings, failed, refresh } = useOutings();
  const o = outings.find(x => x.key === key);
  if (!o) return (
    <View style={{ padding: 16 }}><Card style={{ gap: 12 }}>
      <T>{failed ? 'Nie udało się połączyć. Sprawdź internet.' : 'Nie ma już szczegółów tego wyjścia. Telefon pamięta je z ostatnich 500 wiadomości.'}</T>
      <Button secondary title="Odśwież" onPress={refresh} />
    </Card></View>
  );
  return <Details key={o.key} o={o} />;
}

function Details({ o }: { o: Outing }) {
  const { contacts, elsewhere } = useChat();
  const { tell } = useOutings();
  const [vote, setVote] = useState<number[]>(o.myVote ?? []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const person = (n: number) => contacts.find(k => k.number === n && !k.incoming);
  const name = (n: number) => person(n)?.name ?? 'Znajomy';
  const mine = o.organizer === null;
  const answered = o.guests.filter(g => g.yes);
  const votes = (i: number) => answered.filter(g => g.yes!.includes(i));
  const best = Math.max(...o.options.map((_, i) => votes(i).length));

  const send = async (to: number[], m: Message, done: string) => {
    setBusy(true); setMessage(null);
    const missed = await tell(to.map(person).filter((k): k is Contact => !!k), m);
    setBusy(false);
    setMessage(missed.length ? `Nie udało się wysłać do: ${missed.map(k => k.name).join(', ')}. Spróbuj ponownie za chwilę.` : done);
  };
  const answer = (yes: number[]) => { setVote(yes); send([o.organizer!], { t: 'vote', id: o.id, yes }, 'Głos wysłany.'); };
  const choose = (option: Option, to = o.guests) => send(to.map(g => g.contact), { t: 'final', id: o.id, title: o.title, option }, 'Wysłane do wszystkich.');
  const save = (option: Option) => {
    const link = calendarLink({ name: o.title, address: [option.name, option.address].filter(Boolean).join(', '), eventDate: option.start ? `${option.date}T${option.start}` : option.date });
    router.push({ pathname: '/event', params: { add: packParam(link.slice(link.indexOf('#'))) } });
  };
  const untold = o.guests.filter(g => !g.told && person(g.contact));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Stack.Screen options={{ title: 'Wspólne wyjście' }} />
      <Heading>{o.title}</Heading>
      <T muted>{mine ? `Zaproszone osoby: ${o.guests.length}, odpowiedzi: ${answered.length}` : `Zaprasza ${name(o.organizer!)}. Zaproszone osoby: ${o.people}`}</T>
      {message && <T bold>{message}</T>}
      {o.final ? (
        <Card style={{ gap: 10 }}>
          <T muted size={13}>Ustalone</T>
          <Heading size={18}>{o.final.name}</Heading>
          <T bold>{when(o.final)}</T>
          {!!o.final.address && <T>{o.final.address}</T>}
          <Button title="Dodaj do Polka.Calendar" onPress={() => save(o.final!)} />
          {mine && untold.length > 0 && <Button secondary title={`Wyślij jeszcze do: ${untold.map(g => name(g.contact)).join(', ')}`} disabled={busy} onPress={() => choose(o.final!, untold)} />}
        </Card>
      ) : (
        <>
          {o.options.map((x, i) => (
            <Card key={i} style={{ gap: 10 }}>
              <Heading size={18}>{x.name}</Heading>
              <T bold>{when(x)}</T>
              {!!x.address && <T muted>{x.address}</T>}
              {mine ? (
                <>
                  <T>{votes(i).length ? `Pasuje: ${votes(i).map(g => name(g.contact)).join(', ')}` : 'Nikt jeszcze nie wybrał'}{best > 0 && votes(i).length === best && o.options.length > 1 ? ' · najwięcej głosów' : ''}</T>
                  <Button secondary={votes(i).length < best} title="Wybierz i powiadom" disabled={busy || elsewhere} onPress={() => choose(x)} />
                </>
              ) : <Chips options={[[i, vote.includes(i) ? 'Pasuje mi' : 'Zaznacz, jeśli pasuje']]} selected={() => vote.includes(i)} onPress={() => setVote(vote.includes(i) ? vote.filter(v => v !== i) : [...vote, i])} />}
            </Card>
          ))}
          {mine ? answered.some(g => !g.yes!.length) && <T>Nie mogą: {answered.filter(g => !g.yes!.length).map(g => name(g.contact)).join(', ')}</T> : (
            <>
              <Button title={o.myVote ? 'Zmień głos' : 'Wyślij głos'} disabled={busy || elsewhere || !vote.length} onPress={() => answer(vote)} />
              <Button secondary title="Nie mogę w żadnym terminie" disabled={busy || elsewhere} onPress={() => answer([])} />
              {o.myVote && !message && <T muted>{o.myVote.length ? 'Twój głos jest wysłany. Możesz go zmienić.' : 'Odpowiedź wysłana: nie możesz w żadnym terminie.'}</T>}
              <T muted size={13}>Twój głos zobaczy tylko {name(o.organizer!)}.</T>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}
