'use client';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { APPS, type AppId } from '@/lib/apps';
import { PRIVATE_APPS } from '@/lib/private-apps';
import AppIcon from '@/components/AppIcon';
import { usePopover } from '@/lib/usePopover';

const HREFS: Partial<Record<AppId, string>> = { search: '/', notes: '/notes', calendar: '/calendar', drive: '/drive' };
const isPrivate = (path: string) => path in PRIVATE_APPS;

export default function AppMenu() {
  const { open, setOpen, ref } = usePopover();
  const path = usePathname();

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
            const href = HREFS[a.id];
            const body = <><AppIcon id={a.id} /><span className="app-menu-text"><strong>Polka<span>.{a.name}</span></strong><small>{a.text}{!href && ', tylko w aplikacji na telefon'}</small></span></>;
            if (!href) return <div key={a.id} className="app-menu-item">{body}</div>;
            const props = { href, className: 'app-menu-item', 'aria-current': path === href ? 'page' as const : undefined, onClick: () => setOpen(false) };
            // Między prywatnymi aplikacjami <Link> zachowuje klucz w pamięci. Wejście z zewnątrz musi wczytać stronę z CSP.
            return isPrivate(path) && isPrivate(href) ? <Link key={a.id} {...props}>{body}</Link> : <a key={a.id} {...props}>{body}</a>;
          })}
          <a className="app-menu-foot" href="/prywatnosc">Prywatność</a>
        </nav>
      )}
    </div>
  );
}
