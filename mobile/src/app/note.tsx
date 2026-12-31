import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Gate from '@/components/Gate';
import { Button } from '@/components/ui';
import { usePrivate, type Note } from '@/lib/private';
import { useTheme } from '@/lib/theme';

export default function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Gate><Editor id={id} /></Gate>;
}

function Editor({ id }: { id: string }) {
  const c = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { notes, save, remove, flush } = usePrivate();
  const [note, setNote] = useState<Note>(() => notes.find(n => n.id === id) ?? { id, title: '', body: '', updatedAt: Date.now(), pinned: false, trashed: false });
  const latest = useRef({ note, remove, flush });
  latest.current = { note, remove, flush };

  // Pusta notatka nie zostaje na liście
  useEffect(() => () => {
    const l = latest.current;
    if (!l.note.title.trim() && !l.note.body.trim()) l.remove('notes', l.note.id); else l.flush();
  }, []);

  const edit = (patch: Partial<Note>, delay = 500) => {
    const next = { ...note, ...patch, updatedAt: Date.now() };
    setNote(next);
    if (next.title.trim() || next.body.trim()) save('notes', next, delay);
  };
  const field = { color: c.text, fontSize: 17, padding: 16 } as const;

  return (
    <KeyboardAvoidingView style={{ flex: 1, paddingBottom: bottom, backgroundColor: c.card }} behavior="padding" keyboardVerticalOffset={90}>
      <View style={{ flexDirection: 'row', gap: 8, padding: 12, backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Button secondary title={note.pinned ? 'Odepnij' : 'Przypnij'} onPress={() => edit({ pinned: !note.pinned }, 0)} />
        <Button secondary title="Do kosza" onPress={() => { edit({ trashed: true }, 0); router.back(); }} />
      </View>
      <TextInput style={[field, { fontSize: 24, fontWeight: '700', fontFamily: c.font, paddingBottom: 4 }]} value={note.title} onChangeText={title => edit({ title })} placeholder="Tytuł" placeholderTextColor={c.text2} accessibilityLabel="Tytuł" />
      <TextInput style={[field, { flex: 1, textAlignVertical: 'top', lineHeight: 25 }]} multiline value={note.body} onChangeText={body => edit({ body })} placeholder="Zacznij pisać…" placeholderTextColor={c.text2} accessibilityLabel="Treść" />
    </KeyboardAvoidingView>
  );
}
