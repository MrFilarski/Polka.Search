import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, TextInput, View } from 'react-native';
import Gate from '@/components/Gate';
import MonthGrid, { showDay } from '@/components/MonthGrid';
import { Button, Card, T, useInputStyle } from '@/components/ui';
import { usePrivate } from '@/lib/private';
import { askForReminders } from '@/lib/reminders';
import { REMIND_OPTIONS } from '@/lib/reminders-plan';
import { useTheme } from '@/lib/theme';
import { unpackParam } from '@/lib/vault';
import { draftError, draftFromHash, emptyDraft, localDay, type EventDraft, type Repeat } from '../../../lib/calendar.ts';

const REPEATS: [Repeat, string][] = [['none', 'Nie powtarza się'], ['daily', 'Codziennie'], ['weekly', 'Co tydzień'], ['monthly', 'Co miesiąc'], ['yearly', 'Co rok']];
// 1830 → 18:30, żeby nie szukać dwukropka na klawiaturze numerycznej
const typeTime = (s: string) => { const d = s.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, -2)}:${d.slice(-2)}` : d; };
function parseTime(s: string): string | null {
  if (!s) return '';
  const m = s.match(/^(\d{1,2})(?::(\d\d))?$/);
  return m && Number(m[1]) < 24 && Number(m[2] ?? 0) < 60 ? `${m[1].padStart(2, '0')}:${m[2] ?? '00'}` : null;
}

export default function EventScreen() {
  const params = useLocalSearchParams<{ id?: string; date?: string; add?: string }>();
  return <Gate><EventForm {...params} /></Gate>;
}

function Chips<V>({ options, value, onChange }: { options: [V, string][]; value: V; onChange: (v: V) => void }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(([v, label]) => (
        <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: v === value }} onPress={() => onChange(v)}
          style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: c.control, borderWidth: Math.max(1, c.line), borderColor: v === value ? c.accent : c.border, backgroundColor: v === value ? c.accent : c.card }}>
          <T size={14} style={{ color: v === value ? c.onAccent : c.text }}>{label}</T>
        </Pressable>
      ))}
    </View>
  );
}

function EventForm({ id, date, add }: { id?: string; date?: string; add?: string }) {
  const c = useTheme();
  const input = useInputStyle();
  const { events, save, remove } = usePrivate();
  const [draft, setDraft] = useState<EventDraft>(() => events.find(e => e.id === id) ?? (add ? draftFromHash(unpackParam(add)) : null) ?? emptyDraft(date ?? localDay(new Date())));
  const [picking, setPicking] = useState<'date' | 'endDate' | 'until' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const set = (patch: Partial<EventDraft>) => setDraft(d => ({ ...d, ...patch }));

  const submit = () => {
    const start = parseTime(draft.start), end = parseTime(draft.end);
    if (start === null || end === null) { setMessage('Wpisz godzinę, np. 18:30.'); return; }
    // Całodniowe przypomina się o 9:00, więc minuty przed początkiem nie mają sensu
    const ready = { ...draft, title: draft.title.trim(), start, end, remind: !start && draft.remind && draft.remind < 1440 ? 0 : draft.remind };
    const problem = draftError(ready);
    if (problem) { setMessage(problem); return; }
    save('events', { ...ready, id: id ?? Crypto.randomUUID() });
    router.back();
  };
  const remind = async (value: number | undefined) => {
    setMessage(null);
    if (value !== undefined && !(await askForReminders())) { setMessage('Bez zgody na powiadomienia telefon nie przypomni o wydarzeniu. Możesz ją włączyć w ustawieniach telefonu.'); return; }
    set({ remind: value });
  };
  const confirmRemove = () => Alert.alert('Usunąć wydarzenie?', draft.repeat === 'none' ? draft.title : 'Znikną wszystkie powtórzenia.', [
    { text: 'Usuń', style: 'destructive', onPress: () => { remove('events', id!); router.back(); } }, { text: 'Anuluj', style: 'cancel' },
  ]);

  const day = (key: 'date' | 'endDate' | 'until', label: string, empty: string) => (
    <View style={{ gap: 6 }}>
      <T muted size={13}>{label}</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Button secondary title={draft[key] ? showDay(draft[key], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : empty} onPress={() => setPicking(picking === key ? null : key)} /></View>
        {key !== 'date' && !!draft[key] && <Button secondary title="Wyczyść" onPress={() => set({ [key]: '' })} />}
      </View>
      {picking === key && <Card><MonthGrid selected={draft[key] || draft.date} min={key === 'date' ? undefined : draft.date} onSelect={d => { set({ [key]: d }); setPicking(null); }} /></Card>}
    </View>
  );
  const time = (key: 'start' | 'end', label: string) => (
    <View style={{ flex: 1, gap: 6 }}>
      <T muted size={13}>{label}</T>
      <TextInput style={input} value={draft[key]} onChangeText={s => set({ [key]: typeTime(s) })} keyboardType="number-pad" placeholder="np. 18:30" placeholderTextColor={c.text2} accessibilityLabel={label} />
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        <TextInput style={input} value={draft.title} onChangeText={title => set({ title })} maxLength={200} placeholder="Nazwa wydarzenia" placeholderTextColor={c.text2} accessibilityLabel="Nazwa" />
        {day('date', 'Data', '')}
        {day('endDate', 'Ostatni dzień', 'Ten sam dzień')}
        <View style={{ flexDirection: 'row', gap: 10 }}>{time('start', 'Od godziny')}{time('end', 'Do godziny')}</View>
        <T muted size={13}>Przypomnienie{draft.start ? '' : ' (całodniowe o 9:00)'}</T>
        <Chips options={draft.start ? REMIND_OPTIONS : REMIND_OPTIONS.filter(([m]) => !m || m === 1440)} value={draft.remind} onChange={remind} />
        <T muted size={13}>Powtarzanie{draft.interval ? ` (co ${draft.interval}, z importu)` : ''}</T>
        <Chips options={REPEATS} value={draft.repeat} onChange={repeat => set({ repeat, interval: undefined })} />
        {draft.repeat !== 'none' && day('until', 'Powtarzaj do', 'Bez końca')}
        <TextInput style={input} value={draft.place} onChangeText={place => set({ place })} maxLength={300} placeholder="Miejsce" placeholderTextColor={c.text2} accessibilityLabel="Miejsce" />
        <TextInput style={[input, { minHeight: 96, paddingVertical: 12, textAlignVertical: 'top', borderRadius: Math.min(c.control, 24) }]} multiline value={draft.note} onChangeText={note => set({ note })} placeholder="Notatka" placeholderTextColor={c.text2} accessibilityLabel="Notatka" />
        {message && <T bold>{message}</T>}
        <Button title="Zapisz" onPress={submit} />
        {id && <Button secondary title="Usuń wydarzenie" onPress={confirmRemove} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
