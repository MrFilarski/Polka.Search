'use client';
import { usePathname } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import PolkaDots from '@/components/PolkaDots';
import VaultProvider from '@/components/private/VaultProvider';

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <>
      <PolkaDots />
      <header className="top-nav"><AppHeader app={path === '/calendar' ? 'Calendar' : 'Notes'} href={path} /></header>
      <VaultProvider>{children}</VaultProvider>
    </>
  );
}
