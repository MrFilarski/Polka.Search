'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { SearchResult } from '@/lib/types';
import type { Locale } from '@/lib/i18n';
import { getTranslations } from '@/lib/i18n';
import PolkaDotBackground from './PolkaDotBackground';
import {
  IconSun, IconMoon, IconPin, IconShare, IconThumbUp,
  IconCalendar, IconStore, IconChevronLeft, IconChevronRight, IconSliders,
  IconWeatherSun, IconWeatherCloud, IconWeatherPartly, IconWeatherRain,
  IconWeatherSnow, IconWeatherThunder, IconWeatherFog,
  IconSearch16,
} from './Icons';
import { getPlaceImage } from '@/lib/images';
import { shareResult } from '@/lib/share';
import AiSearchBar from './AiSearchBar';
import AppMenu from './AppMenu';
import Board from './Board';
import OpenNow from './OpenNow';
import NewsTicker from './NewsTicker';
import DetailModal from './DetailModal';
import FeedbackModal from './FeedbackModal';
import AuthModal from './AuthModal';
import { loadAccount, onAccountChange, saveSettings, signOut, takeLegacyLikes, type UserProfile } from '@/lib/account';
import UserMenu from './UserMenu';

interface Props {
  initialResults: SearchResult[];
  initialFailed: boolean;
  locale: Locale;
  defaultLat: number;
  defaultLon: number;
  defaultRadius: number;
}

const ALL_CATEGORIES = [
  { label: 'Odkryj',    filter: '',          alwaysOn: true },
  { label: 'Jedzenie',  filter: 'jedzenie' },
  { label: 'Bary',      filter: 'bar' },
  { label: 'Fitness',   filter: 'fitness' },
  { label: 'Sklepy',    filter: 'sklep' },
  { label: 'Kultura',   filter: 'muzeum' },
  { label: 'Eventy',    filter: 'event' },
  { label: 'Kawiarnie', filter: 'kawiarnia' },
  { label: 'Parki',     filter: 'park' },
  { label: 'Zdrowie',   filter: 'zdrowie' },
  { label: 'Transport', filter: 'transport' },
  { label: 'Hotele',    filter: 'hotel' },
  { label: 'Edukacja',  filter: 'edukacja' },
  { label: 'Sport',     filter: 'sport' },
  { label: 'Usługi',    filter: 'uslugi' },
  { label: 'Rozrywka',  filter: 'rozrywka' },
];

const DEFAULT_ACTIVE = new Set(['Odkryj','Usługi','Jedzenie','Bary','Fitness','Sklepy','Kultura','Eventy']);

function weatherIcon(code: number): React.ReactNode {
  const s = 15;
  if (code === 0)  return <IconWeatherSun size={s} />;
  if (code <= 2)   return <IconWeatherPartly size={s} />;
  if (code === 3)  return <IconWeatherCloud size={s} />;
  if (code <= 49)  return <IconWeatherFog size={s} />;
  if (code <= 67)  return <IconWeatherRain size={s} />;
  if (code <= 77)  return <IconWeatherSnow size={s} />;
  if (code <= 82)  return <IconWeatherRain size={s} />;
  if (code <= 86)  return <IconWeatherSnow size={s} />;
  if (code <= 99)  return <IconWeatherThunder size={s} />;
  return <IconWeatherCloud size={s} />;
}

function weatherDesc(code: number): string {
  if (code === 0)  return 'Bezchmurnie';
  if (code <= 2)   return 'Częściowe zachmurzenie';
  if (code === 3)  return 'Zachmurzenie';
  if (code <= 49)  return 'Mgła';
  if (code <= 67)  return 'Deszcz';
  if (code <= 77)  return 'Śnieg';
  if (code <= 82)  return 'Przelotny deszcz';
  if (code <= 86)  return 'Przelotny śnieg';
  if (code <= 99)  return 'Burza';
  return 'Zmienne';
}

function cardImg(r: SearchResult) { return r.image || getPlaceImage(r.name, r.category, r.tags, 640, 360); }
function thumbImg(r: SearchResult) { return r.image || getPlaceImage(r.name, r.category, r.tags, 120, 90); }

function OpenBadge({ isOpen }: { isOpen?: boolean }) {
  if (isOpen === undefined) return null;
  return <span className={`card-open-badge ${isOpen ? 'open' : 'closed'}`}>{isOpen ? 'Otwarte' : 'Zamknięte'}</span>;
}

function HeroCard({ result, onClick, liked, onLike }: { result: SearchResult; onClick: () => void; liked: boolean; onLike: () => void }) {
  return (
    <div className={`hero-card`} onClick={onClick} style={{ cursor: 'pointer' }}>
      <div className="hero-img-wrap">
        <img src={cardImg(result)} alt="" style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }} />
        <div className="hero-gradient" />
        <OpenBadge isOpen={result.isOpen} />
        {!result.image && <span className="stock-photo-label">Zdjęcie poglądowe</span>}
      </div>
      <div className="hero-body">
        <span className="cat-badge">{result.type === 'Event' ? <><IconCalendar /> Wydarzenie</> : <><IconStore /> Miejsce</>}</span>
        <h2 className="hero-title"><button className="card-open">{result.name}</button></h2>
        <p className="hero-desc">{result.description}</p>
        <div className="card-meta">
          <span style={{display:'flex',alignItems:'center',gap:4}}><IconPin /> {result.address}</span>
          <span>· {result.distance.toFixed(2)} km</span>
        </div>
        <div className="card-actions" onClick={e => e.stopPropagation()}>
          <button className={`action-btn${liked ? ' liked' : ''}`} onClick={onLike} aria-pressed={liked}><IconThumbUp /> {liked ? 'Lubisz' : 'Lubię'}</button>
          <button className="action-btn" onClick={() => shareResult(result)}><IconShare /> Udostępnij</button>
        </div>
      </div>
    </div>
  );
}

function GridCard({ result, onClick, liked, onLike }: { result: SearchResult; onClick: () => void; liked: boolean; onLike: () => void }) {
  return (
    <div className={`grid-card`} onClick={onClick} style={{ cursor: 'pointer' }}>
      <div className="grid-img-wrap">
        <img src={cardImg(result)} alt="" style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }} />
        <OpenBadge isOpen={result.isOpen} />
        {!result.image && <span className="stock-photo-label">Zdjęcie poglądowe</span>}
      </div>
      <div className="grid-body">
        <span className="source-label">{result.category} · {result.distance.toFixed(2)} km</span>
        <h3 className="grid-title"><button className="card-open">{result.name}</button></h3>
        <p className="grid-desc">{result.description}</p>
        <div className="card-actions small" onClick={e => e.stopPropagation()}>
          <button className={`action-btn${liked ? ' liked' : ''}`} onClick={onLike} aria-label={`Lubię: ${result.name}`} aria-pressed={liked}><IconThumbUp /></button>
        </div>
      </div>
    </div>
  );
}

function SideListCard({ result, rank, onClick }: { result: SearchResult; rank: number; onClick: () => void }) {
  return (
    <div className="side-item" onClick={onClick} style={{ cursor: 'pointer' }}>
      <span className="side-rank">{rank}</span>
      <div className="side-body">
        <h4 className="side-title"><button className="card-open">{result.name}</button></h4>
        <span className="side-meta">
          {result.isOpen !== undefined && <span className={`side-open-dot ${result.isOpen ? 'open' : 'closed'}`} />}
          {result.distance.toFixed(2)} km · {result.category}
        </span>
      </div>
      <div className="side-thumb">
        <img src={thumbImg(result)} alt="" style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }} />
      </div>
    </div>
  );
}

export default function SearchPage({ initialResults, initialFailed, locale, defaultLat, defaultLon, defaultRadius }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = getTranslations(locale);
  const tabsRef = useRef<HTMLDivElement>(null);

  const [query]          = useState(searchParams.get('query') ?? '');
  const [latitude, setLatitude]   = useState(String(defaultLat));
  const [longitude, setLongitude] = useState(String(defaultLon));
  const [radius]                  = useState(String(defaultRadius));
  const [locationLabel, setLocationLabel] = useState('Mokotów, Warszawa');
  const [results, setResults]   = useState<SearchResult[]>(initialResults);
  const [loading, setLoading]   = useState(false);
  const [locating, setLocating] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [dark, setDark]         = useState(true);
  const [addressOpen, setAddressOpen] = useState(false);
  const [addressInput, setAddressInput] = useState('');
  const [error, setError]       = useState<string | null>(
    initialFailed ? 'Nie udało się pobrać danych. Spróbuj ponownie.' : null
  );
  const [weather, setWeather]   = useState<{ temp: number; icon: React.ReactNode; desc: string } | null>(null);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [forecast, setForecast] = useState<{
    hourly: { time: string; temp: number; code: number; rain: number }[];
    daily:  { date: string; max: number; min: number; code: number; rain: number }[];
  } | null>(null);
  const [enabledCats, setEnabledCats] = useState<Set<string>>(DEFAULT_ACTIVE);
  const [personalizujOpen, setPersonalizujOpen] = useState(false);
  const [tabsOverflow, setTabsOverflow] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [selectedResult, setSelectedResult] = useState<SearchResult | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [likes, setLikes] = useState<Set<string>>(new Set());
  const [filterOpen, setFilterOpen] = useState(false);
  const [openNow, setOpenNow] = useState(false);
  const [sourceDown, setSourceDown] = useState(initialFailed);
  const searchId = useRef(0);
  const [pageSize, setPageSize] = useState(12);

  const visibleCats = ALL_CATEGORIES.filter(c => enabledCats.has(c.label));

  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return;
    const check = () => setTabsOverflow(el.scrollWidth > el.clientWidth + 4);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [visibleCats.length]);

  useEffect(() => {
    const th = localStorage.getItem('theme');
    if (th === 'light') setDark(false);
    const cats = localStorage.getItem('enabledCats');
    if (cats) try { setEnabledCats(new Set(JSON.parse(cats))); } catch { /* ignore */ }
    setLikes(new Set(takeLegacyLikes()));

    // clock — set immediately so footer renders on client only
    setNow(new Date());
    const tick = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(tick);
  }, []);

  const refreshAccount = useCallback(async () => {
    const profile = await loadAccount();
    if (!profile) return;
    setCurrentUser(profile);
    setLikes(new Set(profile.likes));
    if (profile.enabledCats) setEnabledCats(new Set(profile.enabledCats));
  }, []);

  useEffect(() => onAccountChange(signedIn => {
    if (signedIn) refreshAccount().catch(() => setError('Nie udało się wczytać konta. Odśwież stronę.'));
    else setCurrentUser(null);
  }), [refreshAccount]);

  useEffect(() => {
    document.documentElement.classList.toggle('light-theme', !dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    const lat = parseFloat(latitude), lon = parseFloat(longitude);
    if (isNaN(lat) || isNaN(lon)) return;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}`
      + `&current=temperature_2m,weathercode`
      + `&hourly=temperature_2m,weathercode,precipitation_probability`
      + `&daily=temperature_2m_max,temperature_2m_min,weathercode,precipitation_probability_max`
      + `&timezone=auto&forecast_days=5`;
    fetch(url)
      .then(r => r.json())
      .then(d => {
        const code = d.current.weathercode as number;
        setWeather({ temp: Math.round(d.current.temperature_2m), icon: weatherIcon(code), desc: weatherDesc(code) });

        // find current hour index
        const nowISO = new Date().toISOString().slice(0, 13);
        const startIdx = (d.hourly.time as string[]).findIndex(t => t.startsWith(nowISO));
        const si = startIdx >= 0 ? startIdx : 0;

        setForecast({
          hourly: (d.hourly.time as string[]).slice(si, si + 12).map((t: string, i: number) => ({
            time: t.slice(11, 16),
            temp: Math.round(d.hourly.temperature_2m[si + i]),
            code: d.hourly.weathercode[si + i],
            rain: d.hourly.precipitation_probability[si + i] ?? 0,
          })),
          daily: (d.daily.time as string[]).map((t: string, i: number) => ({
            date: t,
            max:  Math.round(d.daily.temperature_2m_max[i]),
            min:  Math.round(d.daily.temperature_2m_min[i]),
            code: d.daily.weathercode[i],
            rain: d.daily.precipitation_probability_max[i] ?? 0,
          })),
        });
      }).catch(() => {});
  }, [latitude, longitude]);


  // Położenie nie może trafić do adresu strony, bo zostałoby w udostępnianych linkach i historii
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has('latitude') && !params.has('longitude')) return;
    params.delete('latitude'); params.delete('longitude');
    window.history.replaceState(null, '', params.size ? `/?${params}` : '/');
  }, []);

  const doSearch = useCallback(async (q: string, lat: string, lon: string, rad: string) => {
    const id = ++searchId.current;
    setLoading(true); setError(null); setPageSize(12);
    try {
      const params = new URLSearchParams({ query: q, latitude: lat, longitude: lon, radius: rad });
      const res = await fetch(`/api/search?${params}`);
      if (!res.ok) throw new Error();
      const { results: found } = await res.json();
      if (id === searchId.current) { setResults(found); setSourceDown(false); }
    } catch {
      if (id !== searchId.current) return;
      setResults([]); setSourceDown(true);
      setError('Nie udało się pobrać danych. Spróbuj ponownie.');
    } finally { if (id === searchId.current) setLoading(false); }
  }, []);

  const handleTabClick = (idx: number) => {
    setActiveTab(idx);
    doSearch(visibleCats[idx]?.filter ?? '', latitude, longitude, radius);
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) { setAddressOpen(true); return; }
    setLocating(true); setError(null);
    navigator.geolocation.getCurrentPosition(pos => {
      // Około 100 m: wystarcza do szukania w okolicy, a dokładny adres nie opuszcza telefonu
      const lat = pos.coords.latitude.toFixed(3);
      const lon = pos.coords.longitude.toFixed(3);
      setLatitude(lat); setLongitude(lon);
      setLocationLabel(`${lat}°N, ${lon}°E`);
      setLocating(false);
      fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=pl`, { headers: { 'User-Agent': 'PolkaSearch/1.0' } })
        .then(r => r.json()).then(d => {
          const a = d.address;
          const lbl = [a?.suburb ?? a?.neighbourhood, a?.city ?? a?.town].filter(Boolean).join(', ');
          if (lbl) setLocationLabel(lbl);
        }).catch(() => {});
      doSearch(visibleCats[activeTab]?.filter ?? '', lat, lon, radius);
    }, () => { setLocating(false); setAddressOpen(true); }, { timeout: 8000 });
  };

  const handleGeocodeAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressInput.trim()) return;
    geocodeAndSearch(addressInput);
  };

  const geocodeAndSearch = async (query: string) => {
    setLocating(true); setError(null);
    try {
      const params = new URLSearchParams({ q: query, format: 'json', limit: '1', 'accept-language': 'pl' });
      const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { headers: { 'User-Agent': 'PolkaSearch/1.0' } });
      const data = await res.json();
      if (!data[0]) throw new Error();
      const lat = String(parseFloat(data[0].lat).toFixed(6));
      const lon = String(parseFloat(data[0].lon).toFixed(6));
      setLatitude(lat); setLongitude(lon);
      setLocationLabel(data[0].display_name.split(',').slice(0, 3).join(',').trim());
      setAddressInput('');
      doSearch(visibleCats[activeTab]?.filter ?? '', lat, lon, radius);
    } catch { setError('Nie znaleziono podanego adresu.'); }
    finally { setLocating(false); }
  };

  const toggleCat = (label: string, alwaysOn?: boolean) => {
    if (alwaysOn) return;
    const next = new Set(enabledCats);
    next.has(label) ? next.delete(label) : next.add(label);
    setEnabledCats(next);
    localStorage.setItem('enabledCats', JSON.stringify([...next]));
    if (currentUser) saveSettings({ enabled_cats: [...next] }).catch(showSaveError);
  };

  const switchLang = (lang: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('lang', lang);
    router.push(`/?${params}`);
  };

  const showSaveError = () => setError('Nie udało się zapisać na koncie. Sprawdź internet.');

  const handleLike = (name: string) => {
    const next = new Set(likes);
    next.has(name) ? next.delete(name) : next.add(name);
    setLikes(next);
    localStorage.setItem('likes', JSON.stringify([...next]));
    if (currentUser) saveSettings({ likes: [...next] }).catch(showSaveError);
  };

  const handleLogout = async () => {
    await signOut();
    // Ulubione są na koncie, więc nie zostają na wspólnym komputerze
    localStorage.removeItem('likes');
    setLikes(new Set());
  };

  const handleUpdateColor = (color: string) => {
    if (!currentUser) return;
    setCurrentUser({ ...currentUser, dotColor: color });
    saveSettings({ dot_color: color }).catch(showSaveError);
  };

  const filteredResults = filterOpen ? results.filter(r => r.isOpen) : results;
  const pagedResults = filteredResults.slice(0, pageSize);

  const hero = pagedResults[0];
  const gridCards = pagedResults.slice(1, 4);
  const sideList = pagedResults.slice(0, 5);
  const bottomCards = pagedResults.slice(4);

  return (
    <>
      <PolkaDotBackground />
      <div className="portal">
        <nav className="top-nav">

          {/* ── Wiersz 1: logo · pogoda · lokalizacja · GPS · theme ── */}
          <div className="nav-row1">
            <a className="nav-logo" href="/">
              <svg role="img" aria-label="Polka.Search" className="nav-logo-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
                <rect width="32" height="32" rx="7" fill="#0f0f0f"/>
                <text x="16" y="22" textAnchor="middle" fontFamily="'Inter','Segoe UI',Arial,sans-serif" fontSize="15" fontWeight="700" letterSpacing="-1" fill="#ffffff"><tspan>P</tspan><tspan fill="#e8003d">.</tspan><tspan>S</tspan></text>
              </svg>
              <span className="nav-logo-text">Polka<span>.Search</span></span>
            </a>

            <div className="nav-location-group">
              {weather && (
                <div className="weather-wrap">
                  <button className="weather-inline" onClick={() => setWeatherOpen(o => !o)}>
                    {weather.icon}
                    <span>{weather.temp}°C</span>
                    <span className="weather-desc-text">{weather.desc}</span>
                  </button>
                  {weatherOpen && forecast && (
                    <div className="weather-panel">
                      <div className="personalize-header">
                        <span>Prognoza pogody</span>
                        <button className="icon-btn" onClick={() => setWeatherOpen(false)}>✕</button>
                      </div>

                      <div className="weather-panel-section-label">Najbliższe godziny</div>
                      <div className="weather-hourly">
                        {forecast.hourly.map((h, i) => (
                          <div key={i} className="weather-hour-cell">
                            <span className="wh-time">{h.time}</span>
                            <span className="wh-icon">{weatherIcon(h.code)}</span>
                            <span className="wh-temp">{h.temp}°</span>
                            {h.rain > 0 && <span className="wh-rain">{h.rain}%</span>}
                          </div>
                        ))}
                      </div>

                      <div className="weather-panel-section-label" style={{ marginTop: 14 }}>Najbliższe dni</div>
                      <div className="weather-daily">
                        {forecast.daily.map((d, i) => (
                          <div key={i} className="weather-day-row">
                            <span className="wd-date">{new Date(d.date).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                            <span className="wd-icon">{weatherIcon(d.code)}</span>
                            <span className="wd-desc">{weatherDesc(d.code)}</span>
                            {d.rain > 0 && <span className="wh-rain">{d.rain}%</span>}
                            <span className="wd-temps"><strong>{d.max}°</strong> / <span style={{color:'var(--text2)'}}>{d.min}°</span></span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <button className="locate-mini-btn" onClick={handleGeolocate} disabled={locating} title="Użyj GPS">
                <IconPin /> <span className="locate-label">{locating ? 'Lokalizuję…' : locationLabel}</span>
              </button>
            </div>

            <div className="nav-right">
              {currentUser ? (
                <UserMenu profile={currentUser} onLogout={handleLogout} onUpdateColor={handleUpdateColor} />
              ) : (
                <button className="icon-btn" onClick={() => setAuthOpen(true)} title="Zaloguj się">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
                  </svg>
                </button>
              )}
              <button className="icon-btn" onClick={() => setDark(d => !d)} title="Motyw">{dark ? <IconSun /> : <IconMoon />}</button>
              <AppMenu />
            </div>
          </div>

          <NewsTicker locationLabel={locationLabel} />

          {/* ── Wiersz 2: taby · EN/PL/UK · Personalizuj ── */}
          <div className="nav-row2">
            {tabsOverflow && (
              <button className="tab-scroll-btn" aria-label="Przewiń kategorie w lewo" onClick={() => tabsRef.current?.scrollBy({ left: -160, behavior: 'smooth' })}>
                <IconChevronLeft />
              </button>
            )}

            <div className={`nav-tabs-scroll${tabsOverflow ? '' : ' tabs-spread'}`} ref={tabsRef}>
              {visibleCats.map((cat, i) => (
                <button
                  key={cat.label}
                  className={`nav-tab${activeTab === i ? ' active' : ''}`}
                  aria-pressed={activeTab === i}
                  onClick={() => handleTabClick(i)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {tabsOverflow && (
              <button className="tab-scroll-btn" aria-label="Przewiń kategorie w prawo" onClick={() => tabsRef.current?.scrollBy({ left: 160, behavior: 'smooth' })}>
                <IconChevronRight />
              </button>
            )}

            <div className="nav-lang-group">
              {(['en', 'pl', 'uk'] as const).map(lang => (
                <button key={lang} className="lang-pill" onClick={() => switchLang(lang)}>{lang.toUpperCase()}</button>
              ))}
            </div>

            <div className="personalize-wrap">
              <button className="personalize-btn" aria-label="Personalizuj" aria-expanded={personalizujOpen} onClick={() => setPersonalizujOpen(o => !o)}>
                <IconSliders /> <span className="personalize-label">Personalizuj</span>
              </button>
              {personalizujOpen && (
                <div className="personalize-panel">
                  <div className="personalize-header">
                    <span>Wybierz tematy</span>
                    <button className="icon-btn" aria-label="Zamknij" onClick={() => setPersonalizujOpen(false)}>✕</button>
                  </div>
                  <div className="personalize-grid">
                    {ALL_CATEGORIES.map(cat => (
                      <button
                        key={cat.label}
                        className={`personalize-chip${enabledCats.has(cat.label) ? ' active' : ''}${cat.alwaysOn ? ' locked' : ''}`}
                        onClick={() => toggleCat(cat.label, cat.alwaysOn)}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

        </nav>

        {error && <div className="error-bar">{error} <button onClick={() => setError(null)}>✕</button></div>}

        <AiSearchBar latitude={latitude} longitude={longitude} locationLabel={locationLabel}
          onSearch={geocodeAndSearch} />

        <button className={`open-now-btn${openNow ? ' active' : ''}`} aria-expanded={openNow} onClick={() => setOpenNow(o => !o)}>
          <span className="open-dot-mini open" /> Otwarte teraz
          <span className="open-now-hint">jedzenie, zakupy, leki</span>
        </button>
        {openNow && <OpenNow latitude={latitude} longitude={longitude} radius={radius} onSelect={setSelectedResult} />}

        {/* filter bar */}
        <div className="filter-bar">
          <button className={`filter-pill toggle${filterOpen ? ' active' : ''}`} onClick={() => setFilterOpen(o => !o)}>
            <span className={`open-dot-mini ${filterOpen ? 'open' : ''}`} />
            Tylko otwarte
          </button>
          {filteredResults.length !== results.length && (
            <span className="filter-count">{filteredResults.length} z {results.length}</span>
          )}
        </div>

        <main className="portal-main">
          {activeTab === 0 && <Board latitude={latitude} longitude={longitude} locationLabel={locationLabel} onSelect={setSelectedResult} />}
          {loading ? (
            <div className="loading-state"><div className="spinner" /><p>Pobieranie danych z okolicy…</p></div>
          ) : filteredResults.length === 0 ? (
            <div className="empty-state">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.3"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <h3>{sourceDown ? 'Źródło danych nie odpowiada' : 'Brak wyników'}</h3>
              <p>{sourceDown ? 'To chwilowy problem z OpenStreetMap, a nie brak miejsc w okolicy.' : filterOpen ? 'Żadne miejsce z podanymi godzinami nie jest teraz otwarte. Wyłącz filtr, żeby zobaczyć wszystkie.' : 'Spróbuj zwiększyć promień lub zmień lokalizację.'}</p>
              {sourceDown
                ? <button className="filter-pill active" onClick={() => handleTabClick(activeTab)}>Spróbuj ponownie</button>
                : filterOpen && <button className="filter-pill active" onClick={() => setFilterOpen(false)}>Pokaż wszystkie</button>}
            </div>
          ) : (
            <>
              <div className="primary-row">
                <div className="primary-left">{hero && <HeroCard result={hero} onClick={() => setSelectedResult(hero)} liked={likes.has(hero.name)} onLike={() => handleLike(hero.name)} />}</div>
                <aside className="primary-side" tabIndex={0} aria-label="Najbliżej Ciebie">
                  <h3 className="side-heading">Najbliżej Ciebie</h3>
                  <div className="side-list-wrap">
                    {sideList.map((r, i) => <SideListCard key={i} result={r} rank={i + 1} onClick={() => setSelectedResult(r)} />)}
                  </div>
                </aside>
              </div>
              {gridCards.length > 0 && <div className="grid-row">{gridCards.map((r, i) => <GridCard key={i} result={r} onClick={() => setSelectedResult(r)} liked={likes.has(r.name)} onLike={() => handleLike(r.name)} />)}</div>}
              {bottomCards.length > 0 && <div className="grid-row">{bottomCards.map((r, i) => <GridCard key={i} result={r} onClick={() => setSelectedResult(r)} liked={likes.has(r.name)} onLike={() => handleLike(r.name)} />)}</div>}
              {pagedResults.length < filteredResults.length && (
                <div style={{ textAlign: 'center', padding: '24px 0' }}>
                  <button className="load-more-btn" onClick={() => setPageSize(p => p + 12)}>
                    Załaduj więcej ({filteredResults.length - pagedResults.length} pozostałych)
                  </button>
                </div>
              )}
            </>
          )}
        </main>

        {selectedResult && (
          <DetailModal
            result={selectedResult}
            onClose={() => setSelectedResult(null)}
            onLike={handleLike}
            liked={likes.has(selectedResult.name)}
          />
        )}

        <footer className="site-footer">
          <div className="footer-inner">
            <span className="footer-item">
              <IconSearch16 /> {loading ? '…' : `${results.length} wyników`}
            </span>
            <span className="footer-sep">·</span>
            <span className="footer-item">
              <IconPin /> promień {radius} km
            </span>
            <span className="footer-sep">·</span>
            <span className="footer-item footer-time">
              {now ? now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }) : ''}
              &nbsp;
              {now ? now.toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' }) : ''}
            </span>
            <span className="footer-sep footer-right-sep">·</span>
            <span className="footer-item footer-attr">
              Dane: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · <a href="https://wikipedia.org" target="_blank" rel="noopener">Wikipedia</a>
            </span>
            <span className="footer-sep">·</span>
            <a className="footer-feedback-btn" href="/prywatnosc">Prywatność</a>
            <button className="footer-feedback-btn" onClick={() => setFeedbackOpen(true)}>
              Opinie
            </button>
          </div>
        </footer>
      </div>
      {feedbackOpen && <FeedbackModal onClose={() => setFeedbackOpen(false)} />}
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} onProfileSaved={refreshAccount} />}
    </>
  );
}
