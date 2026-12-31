import { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, iframe';

// Okno obsługiwane z klawiatury i czytnika ekranu: fokus wchodzi do środka, nie ucieka pod spód i wraca po zamknięciu
export function useDialog<T extends HTMLElement>(onClose: () => void) {
  const panel = useRef<T>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const el = panel.current!;
    const before = document.activeElement as HTMLElement | null;
    // Pole z autoFocus ma pierwszeństwo
    if (!el.contains(before)) el.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close.current(); return; }
      if (e.key !== 'Tab') return;
      const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = items[0], last = items[items.length - 1], now = document.activeElement;
      if (e.shiftKey ? now === first || now === el : now === last) { e.preventDefault(); (e.shiftKey ? last : first)?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); if (!el.contains(before)) before?.focus(); };
  }, []);
  return { ref: panel, role: 'dialog', 'aria-modal': true, tabIndex: -1 } as const;
}
