import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, T, useInputStyle } from '@/components/ui';
import { PROBLEMS, useChat, type Line } from '@/lib/chat';
import { describe, outingKey, parse } from '@/lib/outings-plan';
import { errorText, rpc } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

export default function ChatScreen() {
  const c = useTheme();
  const input = useInputStyle();
  const { bottom } = useSafeAreaInsets();
  const number = Number(useLocalSearchParams<{ number: string }>().number);
  const { contacts, tick, elsewhere, refresh, activate, trust, send: sendTo, read, codeWith } = useChat();
  const contact = contacts.find(k => k.number === number && !k.incoming);
  const [lines, setLines] = useState<Line[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const load = useCallback(async () => {
    try { const l = await rpc<Line[]>('chat_thread', { p_number: number }); if (alive.current) setLines(l); }
    catch (e) { if (alive.current) setMessage(errorText(e)); }
  }, [number]);
  useEffect(() => { load(); }, [load, tick]);
  useEffect(() => () => { refresh(); }, [refresh]); // po wyjściu licznik nieprzeczytanych się zeruje

  if (!contact) return <Redirect href="/contacts" />;

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true); setMessage(null);
    try { await sendTo(contact, body); setText(''); await load(); }
    catch (e) { setMessage(errorText(e)); }
    finally { setSending(false); }
  };
  const act = async (name: string, args: object) => {
    try { await rpc(name, { p_number: number, ...args }); router.back(); refresh(); } catch (e) { setMessage(errorText(e)); }
  };
  const evidence = () => (lines ?? []).slice(0, 30).reverse().map(l => {
    const o = read(contact, l);
    return { from_reported: !l.mine, body: 'text' in o ? describe(o.text) : PROBLEMS[o.problem], at: l.created_at };
  });
  const showCode = () => Alert.alert('Kod bezpieczeństwa', `${codeWith(contact)}\n\nPorównaj go z kodem na telefonie tej osoby, najlepiej na żywo lub przez telefon. Jeśli są takie same, nikt nie podsłuchuje rozmowy.`);
  const attempt = async (work: () => Promise<void>) => { setMessage(null); try { await work(); } catch (e) { setMessage(errorText(e)); } };
  const menu = () => Alert.alert(contact.name, 'Zgłoszenie wysyła nam odszyfrowane ostatnie 30 wiadomości z tej rozmowy i blokuje tę osobę. Bez zgłoszenia nie możemy ich przeczytać.', [
    { text: 'Zgłoś i zablokuj', style: 'destructive', onPress: () => act('chat_block', { p_reason: 'Zgłoszone z rozmowy', p_messages: evidence() }) },
    { text: 'Tylko zablokuj', style: 'destructive', onPress: () => act('chat_block', {}) },
    { text: 'Anuluj', style: 'cancel' },
  ], { cancelable: true });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: contact.name }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <T muted size={13} style={{ flex: 1 }}>{contact.description || `Numer ${contact.number}`}</T>
        <Button secondary title="Zablokuj lub zgłoś" onPress={menu} />
      </View>
      {elsewhere ? (
        <Card style={{ margin: 12, gap: 10 }}><T>Rozmowy działają teraz na innym telefonie.</T><Button title="Używaj czatu tutaj" onPress={() => attempt(activate)} /></Card>
      ) : contact.keyChanged ? (
        <Card style={{ margin: 12, gap: 10 }}>
          <T bold>Klucz tej osoby się zmienił</T>
          <T>Zwykle oznacza to nowy telefon, ale ktoś może się też podszywać. Zapytaj tę osobę inną drogą i porównajcie kod bezpieczeństwa.</T>
          <Button secondary title="Pokaż nowy kod" onPress={showCode} />
          <Button title="Ufam nowemu kluczowi" onPress={() => attempt(() => trust(contact))} />
        </Card>
      ) : !contact.public_key ? (
        <T muted style={{ padding: 14, textAlign: 'center' }}>Ta osoba musi najpierw otworzyć nową wersję aplikacji.</T>
      ) : (
        <Pressable accessibilityRole="button" onPress={showCode} style={{ minHeight: 44, justifyContent: 'center' }}>
          <T muted size={13} style={{ textAlign: 'center' }}>Szyfrowane end-to-end. Sprawdź kod</T>
        </Pressable>
      )}
      <FlatList inverted style={{ flex: 1 }} data={lines ?? []} keyExtractor={l => String(l.id)} contentContainerStyle={{ padding: 14, gap: 8 }}
        renderItem={({ item: l }) => {
          const o = read(contact, l);
          const outing = 'text' in o ? parse(o.text) : null;
          return (
          <View style={{ alignSelf: l.mine ? 'flex-end' : 'flex-start', maxWidth: '82%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: Math.min(c.radius, 22), backgroundColor: l.mine ? c.brand : c.card, borderWidth: l.mine ? 0 : Math.max(1, c.line), borderColor: c.border }}>
            <T selectable size={16} style={{ color: l.mine ? '#ffffff' : c.text, fontStyle: 'text' in o ? 'normal' : 'italic' }}>{'text' in o ? describe(o.text) : PROBLEMS[o.problem]}</T>
            {outing && <Button secondary title={outing.t === 'plan' && !l.mine ? 'Zobacz i zagłosuj' : 'Zobacz wyjście'} onPress={() => router.push({ pathname: '/outing', params: { key: outingKey({ mine: l.mine, contact: number, message: outing }) } })} />}
            <T size={11} style={{ color: l.mine ? '#ffffff' : c.text2, alignSelf: 'flex-end' }}>{new Date(l.created_at).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}</T>
          </View>
          );
        }} />
      {!lines && !message && <ActivityIndicator accessibilityLabel="Wczytuję" color={c.text} />}
      {lines?.length === 0 && <T muted style={{ padding: 14, textAlign: 'center' }}>Napisz pierwszą wiadomość.</T>}
      {message && <T style={{ padding: 14 }}>{message}</T>}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12, paddingBottom: 12 + bottom, backgroundColor: c.card }}>
        <TextInput style={[input, { flex: 1, maxHeight: 120, paddingVertical: 12, borderRadius: Math.min(c.control, 24), backgroundColor: c.bg }]} multiline value={text} onChangeText={setText} maxLength={1000} placeholder="Napisz wiadomość" placeholderTextColor={c.text2} accessibilityLabel="Wiadomość" />
        <Button title="Wyślij" disabled={!text.trim() || sending || elsewhere || contact.keyChanged || !contact.public_key} onPress={send} />
      </View>
    </KeyboardAvoidingView>
  );
}
