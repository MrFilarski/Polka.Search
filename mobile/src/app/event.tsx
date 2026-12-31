import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, TextInput, View } from 'react-native';
import Gate from '@/components/Gate';
import { Chips, DayField, parseTime, TimeField } from '@/components/fields';
import { Button, T, useInputStyle } from '@/components/ui';
import { usePrivate } from '@/lib/private';
import { askForReminders } from '@/lib/reminders';
import { REMIND_OPTIONS } from '@/lib/reminders-plan';
import { useTheme } from '@/lib/theme';
import { unpackParam } from '@/lib/vault';
import { draftError, draftFromHash, emptyDraft, localDay, type EventDraft, type Repeat } from '../../../lib/calendar.ts';

const REPEATS: [Repeat, string][] = [['none', 'Nie powtarza się'], ['daily', 'Codziennie'], ['weekly', 'Co tydzień'], ['monthly', 'Co miesiąc'], ['yearly', 'Co rok']];
export default function EventScreen() {
  const params = useLocalSearchParams<{ id?: string; date?: string; add?: string }>();
  return <Gate><EventForm {...params} /></Gate>;
}

function EventForm({ id, date, add }: { id?: string; date?: string; add?: string }) {
  const c = useTheme();
  const input = useInputStyle();
  const { events, save, remove } = usePrivate();
  const [draft, setDraft] = useState<EventDraft>(() => events.find(e => e.id === id) ?? (add ? draftFromHash(unpackParam(add)) : null) ?? emptyDraft(date ?? localDay(new Date())));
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

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        <TextInput style={input} value={draft.title} onChangeText={title => set({ title })} maxLength={200} placeholder="Nazwa wydarzenia" placeholderTextColor={c.text2} accessibilityLabel="Nazwa" />
        <DayField label="Data" value={draft.date} onChange={date => set({ date })} />
        <DayField label="Ostatni dzień" value={draft.endDate} min={draft.date} fallback={draft.date} empty="Ten sam dzień" onChange={endDate => set({ endDate })} />
        <View style={{ flexDirection: 'row', gap: 10 }}><TimeField label="Od godziny" value={draft.start} onChange={start => set({ start })} /><TimeField label="Do godziny" value={draft.end} onChange={end => set({ end })} /></View>
        <T muted size={13}>Przypomnienie{draft.start ? '' : ' (całodniowe o 9:00)'}</T>
        <Chips options={draft.start ? REMIND_OPTIONS : REMIND_OPTIONS.filter(([m]) => !m || m === 1440)} selected={v => v === draft.remind} onPress={remind} />
        <T muted size={13}>Powtarzanie{draft.interval ? ` (co ${draft.interval}, z importu)` : ''}</T>
        <Chips options={REPEATS} selected={v => v === draft.repeat} onPress={repeat => set({ repeat, interval: undefined })} />
        {draft.repeat !== 'none' && <DayField label="Powtarzaj do" value={draft.until} min={draft.date} fallback={draft.date} empty="Bez końca" onChange={until => set({ until })} />}
        <TextInput style={input} value={draft.place} onChangeText={place => set({ place })} maxLength={300} placeholder="Miejsce" placeholderTextColor={c.text2} accessibilityLabel="Miejsce" />
        <TextInput style={[input, { minHeight: 96, paddingVertical: 12, textAlignVertical: 'top', borderRadius: Math.min(c.control, 24) }]} multiline value={draft.note} onChangeText={note => set({ note })} placeholder="Notatka" placeholderTextColor={c.text2} accessibilityLabel="Notatka" />
        {message && <T bold>{message}</T>}
        <Button title="Zapisz" onPress={submit} />
        {id && <Button secondary title="Usuń wydarzenie" onPress={confirmRemove} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
