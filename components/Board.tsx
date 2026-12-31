'use client';
import { useEffect, useState } from 'react';
import PolkaDots from './PolkaDots';
import type { SearchResult } from '@/lib/types';
import type { Article } from '@/lib/rss';
import { calendarLink } from '@/lib/calendar';

interface BoardData { events: SearchResult[] | null; culture: Article[]; news: Article[] }

function Links({ title, items }: { title: string; items: Article[] }) {
  if (!items.length) return null;
  return (
    <div className="board-col">
      <h3>{title}</h3>
      {items.slice(0, 5).map(a => (
        <a key={a.link} className="board-link" href={a.link} target="_blank" rel="noopener noreferrer">
          {a.title}<span>{a.source}</span>
        </a>
      ))}
    </div>
  );
}

export default function Board({ latitude, longitude, locationLabel, onSelect }: {
  latitude: string; longitude: string; locationLabel: string; onSelect: (r: SearchResult) => void;
}) {
  const [data, setData] = useState<BoardData | null>(null);
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => { setToday(new Date()); }, []);
  useEffect(() => {
    let current = true;
    const q = new URLSearchParams({ latitude, longitude, location: locationLabel });
    fetch(`/api/board?${q}`).then(r => (r.ok ? r.json() : null)).then(d => { if (current) setData(d); }).catch(() => {});
    return () => { current = false; };
  }, [latitude, longitude, locationLabel]);

  return (
    <section className="board">
      <header className="board-head">
        <PolkaDots brand />
        <span>{today?.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' }) ?? '\u00a0'}</span>
        <h1>Co się dzieje</h1>
        <span>{locationLabel}</span>
      </header>
      {data && (
        <div className="board-body">
          {!!data.events?.length && (
            <div className="board-col">
              <h3>Najbliższe wydarzenia</h3>
              {data.events.slice(0, 6).map((e, i) => (
                <div key={i} className="board-event-row">
                  <button className="board-event" onClick={() => onSelect(e)}>
                    <time>{new Date(e.eventDate!).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })}</time>
                    <span><strong>{e.name}</strong>{e.address} · {e.distance.toFixed(1)} km</span>
                  </button>
                  <a className="board-add" href={calendarLink(e)} aria-label={`Dodaj do kalendarza: ${e.name}`} title="Dodaj do kalendarza">+</a>
                </div>
              ))}
            </div>
          )}
          <Links title="Kultura w Warszawie" items={data.culture} />
          <Links title="Wiadomości" items={data.news} />
        </div>
      )}
    </section>
  );
}
