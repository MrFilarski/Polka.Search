import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Place } from './api';

const KEY = 'favorites-v1';
export const placeId = (p: Place) => `${p.name}|${p.lat?.toFixed(4)}|${p.lon?.toFixed(4)}|${p.eventDate ?? ''}`;

interface Store { favorites: Place[]; toggle: (p: Place) => void; isFavorite: (p: Place) => boolean; selected: Place | null; select: (p: Place) => void; onMap: Place[]; setOnMap: (p: Place[]) => void }
const Ctx = createContext<Store | null>(null);

export function PlacesProvider({ children }: { children: ReactNode }) {
  const [favorites, setFavorites] = useState<Place[]>([]);
  const [selected, select] = useState<Place | null>(null);
  const [onMap, setOnMap] = useState<Place[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => { if (raw) setFavorites(JSON.parse(raw)); }).catch(() => {});
  }, []);

  const isFavorite = (p: Place) => favorites.some(f => placeId(f) === placeId(p));
  const toggle = (p: Place) => {
    // Status otwarcia szybko się dezaktualizuje, więc go nie zapisujemy
    const { isOpen: _o, hoursToday: _h, ...saved } = p;
    const next = isFavorite(p) ? favorites.filter(f => placeId(f) !== placeId(p)) : [saved, ...favorites];
    setFavorites(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };
  return <Ctx.Provider value={{ favorites, toggle, isFavorite, selected, select, onMap, setOnMap }}>{children}</Ctx.Provider>;
}

export function usePlaces() {
  const s = useContext(Ctx);
  if (!s) throw new Error('PlacesProvider missing');
  return s;
}
