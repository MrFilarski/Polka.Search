'use client';
import { useState } from 'react';
import { accountsEnabled, sendFeedback } from '@/lib/account';
import { useDialog } from '@/lib/useDialog';
import { IconClose } from './Icons';

const CATEGORIES = [
  'Błąd / problem techniczny',
  'Brakujące miejsce lub dane',
  'Złe zdjęcie lub opis',
  'Propozycja nowej funkcji',
  'Ogólna opinia',
];

interface Props { onClose: () => void; }

export default function FeedbackModal({ onClose }: Props) {
  const dialog = useDialog<HTMLDivElement>(onClose);
  const [category, setCategory] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category || !text.trim()) return;
    setLoading(true); setError('');
    try { await sendFeedback(category, text); setSent(true); }
    catch { setError('Nie udało się wysłać opinii. Spróbuj ponownie później.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="feedback-backdrop" onClick={onClose}>
      <div {...dialog} aria-label="Opinia o aplikacji" className="feedback-modal" onClick={e => e.stopPropagation()}>
        <button className="feedback-close" aria-label="Zamknij" onClick={onClose}><IconClose /></button>

        {!accountsEnabled ? (
          <div className="feedback-thanks">
            <h3>Opinie jeszcze nie działają</h3>
            <p>Uruchomimy je razem z kontem Polka.</p>
            <button className="feedback-submit" onClick={onClose}>Zamknij</button>
          </div>
        ) : sent ? (
          <div className="feedback-thanks">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><polyline points="9 12 11 14 15 10"/>
            </svg>
            <h3>Dziękujemy za opinię!</h3>
            <p>Twoja opinia pomoże nam udoskonalić Polka.Search.</p>
            <button className="feedback-submit" onClick={onClose}>Zamknij</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <h3 className="feedback-title">Pomóż nam udoskonalić aplikację!</h3>

            <label className="feedback-label" htmlFor="feedback-category">
              Kategoria opinii <span style={{color:'var(--accent)'}}>*</span>
            </label>
            <select
              id="feedback-category"
              className="feedback-select"
              value={category}
              onChange={e => setCategory(e.target.value)}
              required
            >
              <option value="">Wybierz kategorię</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>

            <label className="feedback-label" htmlFor="feedback-text">
              Twoja opinia <span style={{color:'var(--accent)'}}>*</span>
            </label>
            <textarea
              id="feedback-text"
              className="feedback-textarea"
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="Wpisz tutaj swoją opinię. Aby chronić swoją prywatność, nie podawaj informacji osobistych."
              rows={5}
              maxLength={2000}
              required
            />

            <p className="feedback-disclaimer">
              Opinia zapisze się bez konta i adresu e-mail, więc nie możemy na nią odpisać.
            </p>
            {error && <p className="auth-error" role="alert">{error}</p>}

            <div className="feedback-actions">
              <button type="button" className="feedback-cancel" onClick={onClose}>Zamknij</button>
              <button type="submit" className="feedback-submit" disabled={loading || !category || !text.trim()}>
                {loading ? '…' : 'Wyślij'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
