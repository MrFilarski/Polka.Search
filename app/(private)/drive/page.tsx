import type { Metadata } from 'next';
import DriveApp from '@/components/private/DriveApp';
import { pageIcons } from '@/lib/app-icons';

export const metadata: Metadata = {
  title: 'Polka.Drive',
  description: 'Dysk na pliki szyfrowany na Twoim urządzeniu.',
  icons: pageIcons('drive'),
  manifest: '/drive.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Polka.Drive' },
};

export default function Page() {
  return <DriveApp />;
}
