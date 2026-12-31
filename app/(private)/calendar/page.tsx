import type { Metadata } from 'next';
import CalendarApp from '@/components/private/CalendarApp';
import { pageIcons } from '@/lib/app-icons';

export const metadata: Metadata = {
  title: 'Polka.Calendar',
  description: 'Kalendarz szyfrowany na Twoim urządzeniu.',
  icons: pageIcons('calendar'),
  manifest: '/calendar.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Polka.Calendar' },
};

export default function Page() {
  return <CalendarApp />;
}
