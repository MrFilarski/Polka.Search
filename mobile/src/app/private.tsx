import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, ScrollView, Switch, TextInput, View } from 'react-native';
import Gate from '@/components/Gate';
import { Button, Card, Heading, T, useInputStyle } from '@/components/ui';
import { usePrivate } from '@/lib/private';
import { useTheme } from '@/lib/theme';
import { localDay } from '../../../lib/calendar.ts';

export default function PrivateScreen() {
  return <Gate><Settings /></Gate>;
}

function Settings() {
  const c = useTheme();
  const input = useInputStyle();
  const { code, unprotected, showTitles, setShowTitles, exportBackup, importBackup, wipe, lock } = usePrivate();
  const [showCode, setShowCode] = useState(false);
  const [file, setFile] = useState<string | null>(null);
  const [fileCode, setFileCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<string | void>, failure: string) => {
    setBusy(true); setMessage(null);
    // Chwila na odrysowanie ekranu, bo szyfrowanie zajmuje wątek
    await new Promise(r => setTimeout(r, 50));
    try { setMessage((await work()) ?? null); } catch { setMessage(failure); } finally { setBusy(false); }
  };
  const backup = () => run(async () => {
    const out = new File(Paths.cache, `polka-kopia-${localDay(new Date())}.json`);
    await out.write(await exportBackup());
    await Sharing.shareAsync(out.uri, { mimeType: 'application/json', dialogTitle: 'Zapisz kopię' });
  }, 'Nie udało się przygotować kopii.');
  const pick = () => run(async () => {
    const picked = await File.pickFileAsync();
    if (!picked.canceled) { setFile(await picked.result.text()); setFileCode(''); }
  }, 'Nie udało się otworzyć pliku.');
  const load = () => run(async () => {
    const n = await importBackup(file!, fileCode);
    setFile(null);
    return n ? `Wczytane wpisy: ${n}.` : 'Wszystko z tej kopii już tu jest.';
  }, 'Kod nie pasuje do tego pliku albo plik jest uszkodzony.');

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
      {message && <T bold>{message}</T>}
      {unprotected && <Card><T bold>Ten telefon nie ma blokady ekranu</T><T>Każdy, kto weźmie go do ręki, otworzy notatki i kalendarz. Ustaw PIN lub odcisk palca w ustawieniach telefonu.</T></Card>}
      <Card style={{ gap: 12 }}>
        <Heading size={18}>Kopia zapasowa</Heading>
        <T>Notatki i kalendarz są tylko na tym telefonie. Bez kopii znikną razem z nim. Plik jest zaszyfrowany i otwiera go tylko ten kod:</T>
        {showCode ? <T selectable bold size={17} style={{ letterSpacing: 1, lineHeight: 27 }}>{code}</T> : <Button secondary title="Pokaż kod kopii" onPress={() => setShowCode(true)} />}
        <T muted size={13}>Zapisz kod poza telefonem i trzymaj osobno od pliku. Jest taki sam dla wszystkich kopii z tego telefonu.</T>
        <Button title="Zrób kopię" disabled={busy} onPress={backup} />
      </Card>
      <Card style={{ gap: 12 }}>
        <Heading size={18}>Wczytaj kopię</Heading>
        <T>Z innego telefonu albo ze strony Polka.Search. Podaj kod kopii lub kod odzyskiwania ze strony, nie hasło. Wpisy dołączą do tych, które już tu są.</T>
        {file === null ? <Button secondary title="Wybierz plik" disabled={busy} onPress={pick} /> : (
          <>
            <TextInput style={input} value={fileCode} onChangeText={setFileCode} autoCapitalize="characters" autoCorrect={false} placeholder="Kod do pliku" placeholderTextColor={c.text2} accessibilityLabel="Kod do pliku" />
            <Button title={busy ? 'Odszyfrowuję…' : 'Wczytaj'} disabled={busy || !fileCode.trim()} onPress={load} />
            <Button secondary title="Anuluj" disabled={busy} onPress={() => setFile(null)} />
          </>
        )}
      </Card>
      <Card style={{ gap: 12 }}>
        <Heading size={18}>Przypomnienia</Heading>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <T style={{ flex: 1 }}>Pokazuj nazwę wydarzenia</T><Switch value={showTitles} onValueChange={setShowTitles} accessibilityLabel="Pokazuj nazwę wydarzenia" />
        </View>
        <T muted size={13}>Powiadomienie widać na zablokowanym ekranie, a telefon przechowuje jego treść poza szyfrowaniem Polki. Bez tej zgody pokaże tylko godzinę.</T>
        <T muted size={13}>Telefon planuje do 50 przypomnień na najbliższe 60 dni. Otwórz kalendarz raz na jakiś czas, żeby zaplanował kolejne.</T>
      </Card>
      <Button secondary title="Zablokuj teraz" onPress={() => { lock(); }} />
      <Button secondary title="Usuń notatki i kalendarz" onPress={() => Alert.alert('Usunąć wszystko?', 'Notatki i wydarzenia znikną z tego telefonu na stałe. Zostaną tylko w zapisanych kopiach.', [{ text: 'Usuń', style: 'destructive', onPress: () => run(async () => { await wipe(); return 'Usunięte. Nowe kopie będą miały nowy kod.'; }, 'Nie udało się usunąć danych.') }, { text: 'Anuluj', style: 'cancel' }])} />
    </ScrollView>
  );
}
