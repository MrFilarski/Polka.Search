import type { Metadata } from 'next';
import NotesApp from '@/components/private/NotesApp';

export const metadata: Metadata = {
  title: 'Polka.Notes',
  description: 'Notatki szyfrowane na Twoim urządzeniu.',
  manifest: '/notes.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Polka.Notes' },
};

export default function Page() {
  return <NotesApp />;
}
