import type { Metadata } from 'next';
import NotesApp from '@/components/private/NotesApp';
import { pageIcons } from '@/lib/app-icons';

export const metadata: Metadata = {
  title: 'Polka.Notes',
  description: 'Notatki szyfrowane na Twoim urządzeniu.',
  icons: pageIcons('notes'),
  manifest: '/notes.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Polka.Notes' },
};

export default function Page() {
  return <NotesApp />;
}
