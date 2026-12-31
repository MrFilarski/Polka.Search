import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView } from 'react-native';
import Gate from '@/components/Gate';
import MonthGrid, { LONG_DAY, showDay } from '@/components/MonthGrid';
import { Button, Card, Heading, T } from '@/components/ui';
import { usePrivate } from '@/lib/private';
import { eventsOn, localDay, type CalendarEvent, type Repeat } from '../../../lib/calendar.ts';

const REPEATS: Record<Repeat, [string, string]> = { none: ['', ''], daily: ['codziennie', 'dni'], weekly: ['co tydzień', 'tyg.'], monthly: ['co miesiąc', 'mies.'], yearly: ['co rok', 'l.'] };
const when = (e: CalendarEvent) => [
  !e.start ? 'Cały dzień' : e.end ? `${e.start}–${e.end}` : e.start,
  e.repeat === 'none' && e.endDate && e.endDate !== e.date && `do ${showDay(e.endDate, { day: 'numeric', month: 'short' })}`,
  e.repeat !== 'none' && (e.interval ? `co ${e.interval} ${REPEATS[e.repeat][1]}` : REPEATS[e.repeat][0]),
  e.remind !== undefined && 'przypomnienie',
].filter(Boolean).join(' · ');

export default function CalendarScreen() {
  return <Gate><Month /></Gate>;
}

function Month() {
  const { events } = usePrivate();
  const [selected, setSelected] = useState(() => localDay(new Date()));
  const listed = eventsOn(events, selected);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Card><MonthGrid selected={selected} onSelect={setSelected} count={day => eventsOn(events, day).length} /></Card>
      <Button title="Nowe wydarzenie" onPress={() => router.push({ pathname: '/event', params: { date: selected } })} />
      <Heading size={18}>{showDay(selected, LONG_DAY)}</Heading>
      {listed.length === 0 && <T muted>Nic nie zaplanowano.</T>}
      {listed.map(e => (
        <Pressable key={e.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/event', params: { id: e.id } })}>
          <Card><T muted size={13}>{when(e)}</T><T bold size={16}>{e.title}</T>{!!e.place && <T muted>{e.place}</T>}</Card>
        </Pressable>
      ))}
      <Button secondary title="Kopia i ustawienia" onPress={() => router.push('/private')} />
    </ScrollView>
  );
}
