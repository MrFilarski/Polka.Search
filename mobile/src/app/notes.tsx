import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import Gate from '@/components/Gate';
import { Button, Card, T, useInputStyle } from '@/components/ui';
import { usePrivate } from '@/lib/private';
import { useTheme } from '@/lib/theme';

export default function NotesScreen() {
  return <Gate><Notes /></Gate>;
}

function Notes() {
  const c = useTheme();
  const input = useInputStyle();
  const { notes, save, remove } = usePrivate();
  const [query, setQuery] = useState('');
  const [trash, setTrash] = useState(false);
  const words = query.toLocaleLowerCase('pl').split(/\s+/).filter(Boolean);
  const listed = notes
    .filter(n => n.trashed === trash && words.every(w => `${n.title}\n${n.body}`.toLocaleLowerCase('pl').includes(w)))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  const trashed = notes.filter(n => n.trashed).length;

  return (
    <FlatList data={listed} keyExtractor={n => n.id} contentContainerStyle={{ padding: 16, gap: 10 }} keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ gap: 10 }}>
          {!trash && <Button title="Nowa notatka" onPress={() => router.push({ pathname: '/note', params: { id: Crypto.randomUUID() } })} />}
          <TextInput style={input} value={query} onChangeText={setQuery} placeholder={trash ? 'Szukaj w koszu' : 'Szukaj w notatkach'} placeholderTextColor={c.text2} accessibilityLabel="Szukaj" />
        </View>
      }
      renderItem={({ item: n }) => (
        <Pressable accessibilityRole="button" disabled={trash} onPress={() => router.push({ pathname: '/note', params: { id: n.id } })}>
          <Card>
            <T bold size={16}>{n.pinned && <T style={{ color: c.dots[0] }}>● </T>}{n.title.trim() || 'Bez tytułu'}</T>
            {!!n.body && <T muted numberOfLines={2}>{n.body.slice(0, 160)}</T>}
            <T muted size={12}>{new Date(n.updatedAt).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' })}</T>
            {trash && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                <Button secondary title="Przywróć" onPress={() => save('notes', { ...n, trashed: false })} />
                <Button secondary title="Usuń na stałe" onPress={() => remove('notes', n.id)} />
              </View>
            )}
          </Card>
        </Pressable>
      )}
      ListEmptyComponent={<T muted style={{ textAlign: 'center', padding: 24 }}>{words.length ? 'Nic nie pasuje do wyszukiwania.' : trash ? 'Kosz jest pusty.' : 'Nie masz jeszcze notatek.'}</T>}
      ListFooterComponent={
        <View style={{ gap: 10, marginTop: 14 }}>
          {(trash || trashed > 0) && <Button secondary title={trash ? 'Wróć do notatek' : `Kosz (${trashed})`} onPress={() => { setQuery(''); setTrash(!trash); }} />}
          <Button secondary title="Kopia i ustawienia" onPress={() => router.push('/private')} />
        </View>
      } />
  );
}
