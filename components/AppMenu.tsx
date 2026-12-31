'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';

const APPS = [
  { href: '/', name: 'Search', text: 'Miejsca i wydarzenia w okolicy' },
  { href: '/notes', name: 'Notes', text: 'Szyfrowane notatki' },
  { href: '/calendar', name: 'Calendar', text: 'Szyfrowany kalendarz' },
];
const isPrivate = (path: string) => path === '/notes' || path === '/calendar';

export default function AppMenu() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);

  return (
    <div className="app-menu" ref={ref}>
      <button className="icon-btn" aria-label="Aplikacje Polka" title="Aplikacje Polka" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          {[4, 10, 16].flatMap(y => [4, 10, 16].map(x => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" />))}
        </svg>
      </button>
      {open && (
        <nav className="app-menu-panel" aria-label="Aplikacje Polka">
          {APPS.map(a => {
            const body = <><strong>Polka<span>.{a.name}</span></strong><small>{a.text}</small></>;
            const props = { href: a.href, className: 'app-menu-item', 'aria-current': path === a.href ? 'page' as const : undefined, onClick: () => setOpen(false) };
            // Między prywatnymi aplikacjami <Link> zachowuje klucz w pamięci. Wejście z zewnątrz musi wczytać stronę z CSP.
            return isPrivate(path) && isPrivate(a.href) ? <Link key={a.href} {...props}>{body}</Link> : <a key={a.href} {...props}>{body}</a>;
          })}
          <a className="app-menu-foot" href="/prywatnosc">Prywatność</a>
        </nav>
      )}
    </div>
  );
}
