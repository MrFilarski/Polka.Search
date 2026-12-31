'use client';
import { useState } from 'react';
import { loadAccount, saveName, saveSettings, supabase } from '@/lib/account';
import { useDialog } from '@/lib/useDialog';
import { IconClose } from './Icons';

export const DOT_COLORS = [
  { id: 'red',    hex: '#e8003d', label: 'Czerwony' },
  { id: 'blue',   hex: '#3b82f6', label: 'Niebieski' },
  { id: 'green',  hex: '#22c55e', label: 'Zielony' },
  { id: 'purple', hex: '#a855f7', label: 'Fioletowy' },
  { id: 'orange', hex: '#f97316', label: 'Pomarańczowy' },
  { id: 'pink',   hex: '#ec4899', label: 'Różowy' },
  { id: 'cyan',   hex: '#06b6d4', label: 'Cyjan' },
  { id: 'yellow', hex: '#eab308', label: 'Żółty' },
];

interface Props {
  onClose: () => void;
  onProfileSaved: () => Promise<void>;
}

export default function AuthModal({ onClose, onProfileSaved }: Props) {
  const dialog = useDialog<HTMLDivElement>(onClose);
  const [step, setStep] = useState<'email' | 'code' | 'profile'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [dotColor, setDotColor] = useState('#e8003d');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const attempt = async (action: () => Promise<void>, failure: string) => {
    setError(''); setLoading(true);
    try { await action(); } catch { setError(failure); }
    finally { setLoading(false); }
  };

  const sendCode = () => attempt(async () => {
    const { error } = await supabase!.auth.signInWithOtp({ email: email.trim() });
    if (error) throw error;
    setCode(''); setStep('code');
  }, 'Nie udało się wysłać kodu. Sprawdź adres i spróbuj ponownie za minutę.');

  const checkCode = () => attempt(async () => {
    const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    if (error) throw error;
    // Kod jest już zużyty, więc błąd wczytania profilu nie może wyglądać jak zły kod
    const profile = await loadAccount().catch(() => null);
    if (profile && !profile.hasName) setStep('profile'); else onClose();
  }, 'Kod jest nieprawidłowy albo wygasł.');

  const saveProfile = () => attempt(async () => {
    await saveName(name.trim());
    await saveSettings({ dot_color: dotColor });
    await onProfileSaved();
    onClose();
  }, 'Nie udało się zapisać. Spróbuj ponownie.');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 'email') sendCode();
    else if (step === 'code') checkCode();
    else saveProfile();
  };

  return (
    <div className="feedback-backdrop" onClick={onClose}>
      <div {...dialog} className="feedback-modal auth-modal" aria-label="Konto Polka" onClick={e => e.stopPropagation()}>
        <button className="feedback-close" aria-label="Zamknij" onClick={onClose}><IconClose /></button>
        <h3 className="auth-title">Konto Polka</h3>

        {!supabase ? (
          <p className="auth-hint">Konta pojawią się wkrótce. Ulubione zapisują się na razie w tej przeglądarce.</p>
        ) : (
          <form onSubmit={submit}>
            {step === 'email' && (
              <>
                <p className="auth-hint">Jedno konto na stronie i w aplikacji. Bez hasła: wyślemy Ci kod.</p>
                <label className="feedback-label" htmlFor="auth-email">E-mail</label>
                <input id="auth-email" className="feedback-input" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="twoj@email.pl" autoFocus />
                <p className="auth-hint">Na koncie zapisujemy e-mail, nazwę, ulubione i wybrane kategorie. Wszystko możesz pobrać i usunąć.</p>
              </>
            )}

            {step === 'code' && (
              <>
                <p className="auth-hint">Kod wysłaliśmy na {email.trim()}.</p>
                <label className="feedback-label" htmlFor="auth-code">Kod z e-maila</label>
                <input id="auth-code" className="feedback-input auth-code" required inputMode="numeric" autoComplete="one-time-code" pattern="\s*[0-9]{6,10}\s*" value={code} onChange={e => setCode(e.target.value)} autoFocus />
                <button type="button" className="auth-link" onClick={() => { setError(''); setStep('email'); }}>Zmień adres lub wyślij nowy kod</button>
              </>
            )}

            {step === 'profile' && (
              <>
                <label className="feedback-label" htmlFor="auth-name">Nazwa</label>
                <input id="auth-name" className="feedback-input" required minLength={2} maxLength={30} value={name} onChange={e => setName(e.target.value)} placeholder="Jak mamy Cię nazywać?" autoFocus />
                <label className="feedback-label">Kolor kropki na awatarze</label>
                <div className="auth-color-grid">
                  {DOT_COLORS.map(c => (
                    <button key={c.id} type="button" className={`auth-color-btn${dotColor === c.hex ? ' selected' : ''}`} style={{ '--dot': c.hex } as React.CSSProperties} onClick={() => setDotColor(c.hex)} title={c.label}>
                      <span className="auth-color-dot" />
                    </button>
                  ))}
                </div>
              </>
            )}

            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" className="feedback-submit" style={{ marginTop: 20 }} disabled={loading || (step === 'profile' && name.trim().length < 2)}>
              {loading ? '…' : step === 'email' ? 'Wyślij kod' : step === 'code' ? 'Zaloguj się' : 'Zapisz'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
