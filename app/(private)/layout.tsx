'use client';
import { usePathname } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import PolkaDots from '@/components/PolkaDots';
import VaultProvider from '@/components/private/VaultProvider';
import { PRIVATE_APPS } from '@/lib/private-apps';

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <>
      <PolkaDots />
      <header className="top-nav"><AppHeader app={PRIVATE_APPS[path]?.app} href={path} /></header>
      <VaultProvider>{children}</VaultProvider>
    </>
  );
}
