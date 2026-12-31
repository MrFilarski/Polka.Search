'use client';
import { useEffect, useState } from 'react';
import type { SearchResult } from '@/lib/types';

const GROUPS = [
  { title: 'Zjeść', categories: ['Restauracja', 'Kawiarnia', 'Fast Food', 'Food Court', 'Lodziarnia'] },
  { title: 'Zrobić zakupy', categories: ['Supermarket', 'Sklep', 'Piekarnia'] },
  { title: 'Kupić leki', categories: ['Apteka'] },
];

export default function OpenNow({ latitude, longitude, radius, onSelect }: {
  latitude: string; longitude: string; radius: string; onSelect: (r: SearchResult) => void;
}) {
  const [places, setPlaces] = useState<SearchResult[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setPlaces(null); setFailed(false);
    const q = new URLSearchParams({ query: 'teraz', latitude, longitude, radius });
    fetch(`/api/search?${q}`)
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(d => { if (current) setPlaces(d.results); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [latitude, longitude, radius, attempt]);

  return (
    <section className="board open-now">
      {failed ? (
        <div className="open-now-status">
          <p>Źródło danych chwilowo nie odpowiada.</p>
          <button className="filter-pill active" onClick={() => setAttempt(a => a + 1)}>Spróbuj ponownie</button>
        </div>
      ) : !places ? (
        <div className="open-now-status" role="status" aria-label="Wczytuję"><div className="spinner" /></div>
      ) : (
        <div className="board-body">
          {GROUPS.map(g => {
            const items = places.filter(p => g.categories.includes(p.category)).slice(0, 5);
            return (
              <div key={g.title} className="board-col">
                <h3>{g.title}</h3>
                {items.map(p => (
                  <button key={p.osmId} className="board-link" onClick={() => onSelect(p)}>
                    {p.name}<span>{p.hoursToday} · {p.distance.toFixed(1)} km</span>
                  </button>
                ))}
                {!items.length && <p className="open-now-empty">Nie znaleźliśmy otwartych miejsc w promieniu {radius} km.</p>}
              </div>
            );
          })}
        </div>
      )}
      <p className="open-now-note">Tylko miejsca, które podają godziny w OpenStreetMap. W święta i niedziele niehandlowe godziny mogą być inne.</p>
    </section>
  );
}
