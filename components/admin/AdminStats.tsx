'use client';
import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import type { SearchResult } from '@/lib/types';

function KpiCard({ label, value, sub, color = '#fff' }: { label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <div className="akpi-card">
      <div className="akpi-label">{label}</div>
      <div className="akpi-value" style={{ color }}>{value}</div>
      {sub && <div className="akpi-sub">{sub}</div>}
    </div>
  );
}

export default function AdminStats() {
  const [places, setPlaces] = useState<SearchResult[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/search?latitude=52.1741&longitude=20.9962&radius=2')
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(d => setPlaces(d.results))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="admin-loading"><div className="admin-spinner" />Ładowanie danych…</div>;
  if (!places) return <div className="admin-error">Błąd ładowania danych</div>;

  const share = (n: number) => places.length ? `${Math.round((n / places.length) * 100)}% wyników` : '—';
  const withHours = places.filter(p => p.openingHours).length;
  const withPhone = places.filter(p => p.phone).length;
  const withPhoto = places.filter(p => p.image).length;

  const counts = new Map<string, number>();
  for (const p of places) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  const categories = [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 12);

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1 className="admin-h1">Analytics</h1>
        <span className="admin-badge green">● Live</span>
      </div>

      <div className="akpi-grid">
        <KpiCard label="Wyniki" value={places.length} sub="Mokotów, promień 2 km" color="#f59e0b" />
        <KpiCard label="Z godzinami otwarcia" value={withHours} sub={share(withHours)} />
        <KpiCard label="Z telefonem" value={withPhone} sub={share(withPhone)} />
        <KpiCard label="Z prawdziwym zdjęciem" value={withPhoto} sub={share(withPhoto)} />
      </div>

      <div className="achart-card">
        <h3 className="achart-title">Najczęstsze kategorie</h3>
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={categories} layout="vertical" margin={{ top: 8, right: 16, bottom: 0, left: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f1f2e" horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={{ fill: '#666', fontSize: 11 }} tickLine={false} />
            <YAxis type="category" dataKey="name" width={110} tick={{ fill: '#666', fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ background: '#111118', border: '1px solid #222', borderRadius: 8, color: '#fff', fontSize: 12 }} />
            <Bar dataKey="count" name="Miejsca" fill="#6366f1" radius={[0, 3, 3, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="admin-info-box" style={{ marginTop: 28 }}>
        Odwiedziny nie są jeszcze mierzone. Pojawią się po podłączeniu narzędzia statystyk, np. Vercel Web Analytics.
      </div>
    </div>
  );
}
