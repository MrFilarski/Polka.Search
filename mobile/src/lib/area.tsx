import * as Location from 'expo-location';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { DEFAULT_COORDS, geocode, type Coords } from './api';
import { readJson, writeJson } from './storage';

export const RADII = [0.5, 1, 2, 5] as const;
interface Saved { coords: Coords; radius: number }
interface Area extends Saved {
  category: string; notice: string | null;
  setCategory: (id: string) => void; setRadius: (km: number) => void;
  locate: () => Promise<void>; findAddress: (text: string) => Promise<boolean>;
}
const KEY = 'area-v1';
const Ctx = createContext<Area | null>(null);

// Wspólna okolica dla plakatu, listy i mapy, pamiętana między uruchomieniami
export function AreaProvider({ children }: { children: ReactNode }) {
  const [area, setArea] = useState<Saved | null>(null);
  const [category, setCategory] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => { readJson<Saved>(KEY).then(s => setArea(s ?? { coords: DEFAULT_COORDS, radius: 1 })); }, []);
  if (!area) return null;

  const update = (patch: Partial<Saved>) => setArea(prev => {
    const next = { ...prev!, ...patch };
    writeJson(KEY, next);
    return next;
  });
  const locate = async () => {
    setNotice(null);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) { setNotice('Brak zgody na lokalizację. Możesz wpisać adres w zakładce Miejsca.'); return; }
      const { coords: g } = await Location.getCurrentPositionAsync({});
      const [a] = await Location.reverseGeocodeAsync({ latitude: g.latitude, longitude: g.longitude }).catch(() => []);
      const label = [a?.district, a?.city].filter(Boolean).join(', ');
      update({ coords: { lat: g.latitude, lon: g.longitude, label: label || 'Twoja okolica' } });
    } catch { setNotice('Nie udało się ustalić lokalizacji.'); }
  };
  const findAddress = async (text: string) => {
    setNotice(null);
    try {
      const hit = await geocode(text);
      if (hit) { update({ coords: hit }); return true; }
      setNotice('Nie znaleziono tego adresu.');
    } catch { setNotice('Nie udało się wyszukać adresu.'); }
    return false;
  };
  return <Ctx.Provider value={{ ...area, category, notice, setCategory, setRadius: radius => update({ radius }), locate, findAddress }}>{children}</Ctx.Provider>;
}

export function useArea() {
  const a = useContext(Ctx);
  if (!a) throw new Error('AreaProvider missing');
  return a;
}
