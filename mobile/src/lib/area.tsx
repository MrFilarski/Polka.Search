import * as Location from 'expo-location';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { DEFAULT_COORDS, geocode, type Coords } from './api';

interface Area { coords: Coords; notice: string | null; locate: () => Promise<void>; findAddress: (text: string) => Promise<boolean> }
const Ctx = createContext<Area | null>(null);

// Wspólna okolica dla tablicy i listy miejsc
export function AreaProvider({ children }: { children: ReactNode }) {
  const [coords, setCoords] = useState<Coords>(DEFAULT_COORDS);
  const [notice, setNotice] = useState<string | null>(null);

  const locate = async () => {
    setNotice(null);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) { setNotice('Brak zgody na lokalizację. Możesz wpisać adres w zakładce Miejsca.'); return; }
      const { coords: g } = await Location.getCurrentPositionAsync({});
      const at = { latitude: g.latitude, longitude: g.longitude };
      const [a] = await Location.reverseGeocodeAsync(at).catch(() => []);
      const label = [a?.district, a?.city].filter(Boolean).join(', ');
      setCoords({ lat: g.latitude, lon: g.longitude, label: label || 'Twoja okolica' });
    } catch { setNotice('Nie udało się ustalić lokalizacji.'); }
  };
  const findAddress = async (text: string) => {
    setNotice(null);
    try {
      const hit = await geocode(text);
      if (hit) { setCoords(hit); return true; }
      setNotice('Nie znaleziono tego adresu.');
    } catch { setNotice('Nie udało się wyszukać adresu.'); }
    return false;
  };
  return <Ctx.Provider value={{ coords, notice, locate, findAddress }}>{children}</Ctx.Provider>;
}

export function useArea() {
  const a = useContext(Ctx);
  if (!a) throw new Error('AreaProvider missing');
  return a;
}
