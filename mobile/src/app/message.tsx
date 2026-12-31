import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { Button, Heading, T } from '@/components/ui';
import { useInbox } from '@/lib/inbox';

export default function MessageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { messages, remove } = useInbox();
  const [error, setError] = useState(false);
  const m = messages?.find(x => String(x.id) === id);
  if (!m) return <Redirect href="/inbox" />;

  const confirm = () => Alert.alert('Usunąć wiadomość?', 'Tego nie da się cofnąć.', [
    { text: 'Anuluj', style: 'cancel' },
    { text: 'Usuń', style: 'destructive', onPress: async () => { if (await remove(m.id)) { if (router.canGoBack()) router.back(); } else setError(true); } },
  ]);
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Heading size={24}>{m.subject}</Heading>
      <T muted size={13}>{m.sender} · {new Date(m.created_at).toLocaleString('pl-PL', { dateStyle: 'long', timeStyle: 'short' })}</T>
      <T size={16} selectable style={{ lineHeight: 24 }}>{m.body}</T>
      {error && <T>Nie udało się usunąć wiadomości.</T>}
      <Button secondary title="Usuń wiadomość" onPress={confirm} />
    </ScrollView>
  );
}
