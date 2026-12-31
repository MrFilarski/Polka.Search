import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import type { Place } from '@/lib/api';
import { errorText, rpc, supabase, useSession } from '@/lib/supabase';
import { unlockedBetween } from '@/lib/theme';
import { Button, T } from './ui';

export default function CheckIn({ place }: { place: Place }) {
  const { session, ready } = useSession();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [unlocked, setUnlocked] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (!supabase || !ready || !place.osmId || place.lat === undefined || place.lon === undefined) return null;
  if (!session) return <Button title="Zaloguj się i zbieraj punkty" onPress={() => router.navigate('/points')} />;

  const checkIn = async () => {
    setBusy(true); setMessage(null);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) { setMessage('Bez zgody na lokalizację nie potwierdzimy wizyty.'); return; }
      let pos: Location.LocationObject;
      try { pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }); }
      catch { setMessage('Nie udało się ustalić lokalizacji. Włącz GPS i spróbuj ponownie.'); return; }
      if (pos.mocked) { setMessage('Wyłącz symulowanie lokalizacji, żeby zbierać punkty.'); return; }
      const points = await rpc<number>('check_in', {
        p_osm_id: place.osmId, p_name: place.name, p_lat: place.lat, p_lon: place.lon,
        p_user_lat: pos.coords.latitude, p_user_lon: pos.coords.longitude,
      });
      setDone(true); setMessage(`+${points} punktów za tę wizytę!`);
      // Punkty są już zapisane, więc błąd tego zapytania niczego nie psuje
      rpc<number>('my_points').then(total => setUnlocked(unlockedBetween(total - points, total)?.name ?? null)).catch(() => {});
    } catch (e) { setMessage(errorText(e)); }
    finally { setBusy(false); }
  };

  return (
    <>
      <Button title={done ? 'Wizyta zapisana' : busy ? 'Sprawdzam lokalizację…' : 'Jestem tutaj (+5 pkt)'} disabled={busy || done} onPress={checkIn} />
      {message && <T>{message}</T>}
      {unlocked && <Button title={`Nowy motyw: ${unlocked}. Zobacz!`} onPress={() => router.push('/themes')} />}
    </>
  );
}
