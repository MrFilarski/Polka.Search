import StoredTheme from '@/components/StoredTheme';
import VaultProvider from '@/components/private/VaultProvider';

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  return <><StoredTheme /><VaultProvider>{children}</VaultProvider></>;
}
