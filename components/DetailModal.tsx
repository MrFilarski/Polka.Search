'use client';
import { useEffect, useState } from 'react';
import type { SearchResult } from '@/lib/types';
import { getPlaceImage } from '@/lib/images';
import { calendarLink } from '@/lib/calendar';
import { IconPin, IconShare, IconThumbUp, IconCalendar, IconClose } from './Icons';

interface Props {
  result: SearchResult;
  onClose: () => void;
  onLike: (name: string) => void;
  liked: boolean;
}

export default function DetailModal({ result, onClose, onLike, liked }: Props) {
  const phone = result.phone;
  const [mapOpen, setMapOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const handleShare = async () => {
    const text = `${result.name} – ${result.address}`;
    if (navigator.share) {
      await navigator.share({ title: result.name, text, url: window.location.href }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(text).catch(() => {});
    }
  };

  const mapSrc = result.lat && result.lon
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${result.lon - 0.008},${result.lat - 0.005},${result.lon + 0.008},${result.lat + 0.005}&layer=mapnik&marker=${result.lat},${result.lon}`
    : null;

  const directionsUrl = result.lat && result.lon
    ? `https://www.openstreetmap.org/directions?from=&to=${result.lat},${result.lon}`
    : `https://www.openstreetmap.org/search?query=${encodeURIComponent(result.address)}`;

  const reviewsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    result.address.startsWith('Brak adresu') ? `${result.name} ${result.lat},${result.lon}` : `${result.name}, ${result.address}`
  )}`;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}><IconClose /></button>

        {/* hero image */}
        <div className="modal-hero">
          <img src={result.image ?? getPlaceImage(result.name, result.category, result.tags, 800, 400)}
            alt={result.name} className="modal-hero-img" />
          <div className="modal-hero-gradient" />
          {!result.image && <span className="stock-photo-label">Zdjęcie poglądowe</span>}
          <div className="modal-hero-text">
            {result.isOpen !== undefined && (
              <span className={`modal-open-badge ${result.isOpen ? 'open' : 'closed'}`}>
                {result.isOpen ? 'Otwarte' : 'Zamknięte'}
              </span>
            )}
            <h2 className="modal-title">{result.name}</h2>
            <span className="modal-category">{result.category}</span>
          </div>
        </div>

        <div className="modal-body">
          {result.type === 'Business' && (
            <div className="modal-rating-row">
              <span className="modal-hours">{result.hoursToday ?? 'Brak danych o godzinach otwarcia'}</span>
            </div>
          )}

          {/* description */}
          <p className="modal-desc">{result.description}</p>

          {/* info rows */}
          <div className="modal-info">
            <div className="modal-info-row">
              <IconPin />
              <span>{result.address}</span>
            </div>
            {result.eventDate && (
              <div className="modal-info-row">
                <IconCalendar />
                <span>{new Date(result.eventDate).toLocaleString('pl-PL', result.eventDate.length > 10 ? { dateStyle: 'full', timeStyle: 'short' } : { dateStyle: 'full' })}</span>
              </div>
            )}
            {phone && (
              <div className="modal-info-row">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 1.27h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.91a16 16 0 0 0 6 6l.91-.91a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 21.73 16z"/>
                </svg>
                <a href={`tel:${phone.replace(/\s/g, '')}`} className="modal-phone">{phone}</a>
              </div>
            )}
            {result.website && (
              <div className="modal-info-row">
                <IconShare />
                <a href={result.website} target="_blank" rel="noopener noreferrer" className="modal-phone">
                  {result.type === 'Event' ? 'Szczegóły i bilety' : new URL(result.website).hostname.replace(/^www\./, '')}
                </a>
              </div>
            )}
            <div className="modal-info-row">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
              </svg>
              <span>{result.distance.toFixed(2)} km od Ciebie</span>
            </div>
          </div>

          {/* action buttons */}
          <div className="modal-actions">
            <button className={`modal-action-btn${liked ? ' liked' : ''}`} onClick={() => onLike(result.name)}>
              <IconThumbUp /> {liked ? 'Lubisz to' : 'Lubię to'}
            </button>
            <button className="modal-action-btn" onClick={handleShare}>
              <IconShare /> Udostępnij
            </button>
            {result.eventDate && <a className="modal-action-btn" href={calendarLink(result)}><IconCalendar /> Do kalendarza</a>}
            {result.type === 'Business' && (
              <a className="modal-action-btn" href={reviewsUrl} target="_blank" rel="noopener noreferrer">Opinie w Google</a>
            )}
            <a className="modal-action-btn" href={directionsUrl} target="_blank" rel="noopener noreferrer">
              <IconPin /> Trasa
            </a>
          </div>

          {/* tags */}
          {result.tags.length > 0 && (
            <div className="modal-tags">
              {result.tags.map(t => <span key={t} className="modal-tag">{t}</span>)}
            </div>
          )}

          {/* map */}
          {mapSrc && (
            <div className="modal-map">
              {mapOpen
                ? <iframe src={mapSrc} width="100%" height="220" style={{ border: 0, borderRadius: 10 }} title="Mapa" />
                : <button className="modal-map-open" onClick={() => setMapOpen(true)}>Pokaż mapę<span>Wczyta się z OpenStreetMap</span></button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
