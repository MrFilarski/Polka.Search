import type { Metadata } from 'next';
import DriveApp from '@/components/private/DriveApp';

export const metadata: Metadata = {
  title: 'Polka.Drive',
  description: 'Dysk na pliki szyfrowany na Twoim urządzeniu.',
  manifest: '/drive.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Polka.Drive' },
};

export default function Page() {
  return <DriveApp />;
}
