import type { ReactNode } from 'react';
import AppMenu from './AppMenu';
import PolkaDots from './PolkaDots';
import ThemeMenu from './ThemeMenu';

// Ten sam pasek w każdej aplikacji: nazwa, a po prawej motyw i menu aplikacji.
// `actions` to przyciski danej aplikacji, `children` jej własna część paska.
export default function AppHeader({ app, href, actions, children }: { app?: string; href: string; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="nav-row1">
      <PolkaDots brand />
      <a className="nav-logo" href={href}>Polka{app && <span>.{app}</span>}</a>
      {children}
      <div className="nav-right">{actions}<ThemeMenu /><AppMenu /></div>
    </div>
  );
}
