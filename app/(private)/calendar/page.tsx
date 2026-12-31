import type { Metadata } from 'next';
import CalendarApp from '@/components/private/CalendarApp';

export const metadata: Metadata = {
  title: 'Polka.Calendar',
  description: 'Kalendarz szyfrowany na Twoim urządzeniu.',
  manifest: '/calendar.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Polka.Calendar' },
};

export default function Page() {
  return <CalendarApp />;
}
