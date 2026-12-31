'use client';
import { useEffect, useState } from 'react';
import { applyStoredTheme, CHOICES, chooseTheme, THEME_EVENT } from '@/lib/theme-dom';
import { usePopover } from '@/lib/usePopover';

export default function ThemeMenu() {
  const { open, setOpen, ref } = usePopover();
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const read = () => setCurrent(document.documentElement.dataset.theme ?? 'dark');
    // Motyw mógł się zmienić w innej karcie albo na stronie, z której wraca się przyciskiem „wstecz”
    const refresh = () => { applyStoredTheme(); window.dispatchEvent(new Event(THEME_EVENT)); };
    refresh(); read();
    window.addEventListener(THEME_EVENT, read);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(THEME_EVENT, read);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return (
    <div className="app-menu" ref={ref}>
      <button className="icon-btn" aria-label="Motyw" title="Motyw" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3a9 9 0 1 0 0 18c1.7 0 2.2-1.2 1.7-2.4-.6-1.5.3-2.6 1.8-2.6H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10z"/>
          {[[7.5, 11.5], [10.5, 7.5], [15.5, 8]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1" fill="currentColor" />)}
        </svg>
      </button>
      {open && (
        <div className="app-menu-panel" role="group" aria-label="Motyw">
          {CHOICES.map(t => (
            <button key={t.id} className="app-menu-item theme-item" aria-pressed={current === t.id} onClick={() => chooseTheme(t.id)}>
              <span className="theme-swatch" data-theme={t.id === 'dark' || t.id === 'light' ? 'classic' : t.id} style={{ backgroundColor: t.brand, borderColor: t.bg }} />
              {t.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
