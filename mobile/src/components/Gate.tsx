import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { usePrivate } from '@/lib/private';
import { Button, Card, Heading, T } from './ui';

// Zawartość powstaje dopiero po odblokowaniu, a po zablokowaniu znika z ekranu i z pamięci
export default function Gate({ children }: { children: ReactNode }) {
  const { state, error, damaged, unlock, wipe } = usePrivate();
  const [busy, setBusy] = useState(false);
  const asked = useRef(false);
  const open = async () => { setBusy(true); try { await unlock(); } finally { setBusy(false); } };
  // Pyta samo tylko przy wejściu na ekran. Po zablokowaniu czeka na przycisk, bo inaczej od razu by się odblokowało.
  useEffect(() => { if (!asked.current) { asked.current = true; if (state === 'locked') open(); } });

  if (state === 'open') return (
    <View style={{ flex: 1 }}>
      {error && <T bold style={{ padding: 12 }}>{error}</T>}
      {damaged > 0 && <T style={{ padding: 12 }}>Wpisy, których nie da się odczytać: {damaged}. Pozostałe są w porządku.</T>}
      {children}
    </View>
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card style={{ gap: 12 }}>
        {state === 'lost' ? (
          <>
            <Heading>Brak klucza do danych</Heading>
            <T>Na tym telefonie są zaszyfrowane notatki lub wydarzenia, ale nie ma klucza, który je otwiera. Zwykle dzieje się tak po przeniesieniu danych na nowy telefon.</T>
            <T>Zacznij od nowa, a potem wczytaj plik kopii zapasowej.</T>
            <Button title="Usuń nieczytelne dane i zacznij od nowa" onPress={() => Alert.alert('Zacząć od nowa?', 'Nieczytelne dane znikną z tego telefonu na stałe.', [{ text: 'Usuń', style: 'destructive', onPress: () => { wipe(); } }, { text: 'Anuluj', style: 'cancel' }])} />
          </>
        ) : (
          <>
            <Heading>Notatki i kalendarz</Heading>
            <T>Są zaszyfrowane na tym telefonie. Otwiera je odcisk palca, twarz albo blokada ekranu.</T>
            {error && <T bold>{error}</T>}
            <Button title="Otwórz" disabled={busy} onPress={open} />
          </>
        )}
      </Card>
    </ScrollView>
  );
}
