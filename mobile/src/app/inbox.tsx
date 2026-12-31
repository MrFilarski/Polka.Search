import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import SignIn from '@/components/SignIn';
import { Button, Card, T } from '@/components/ui';
import { useInbox } from '@/lib/inbox';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

export default function InboxScreen() {
  const c = useTheme();
  const { signedIn, ready, messages, failed, refresh, markRead } = useInbox();
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  if (!supabase) return <T muted style={{ padding: 16 }}>Skrzynka pojawi się wkrótce.</T>;
  if (!ready) return <ActivityIndicator accessibilityLabel="Wczytuję" style={{ marginTop: 40 }} color={c.text} />;
  if (!signedIn) return <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled"><SignIn title="Zaloguj się, żeby otworzyć skrzynkę" /></ScrollView>;

  return (
    <FlatList data={messages ?? []} keyExtractor={m => String(m.id)} contentContainerStyle={{ padding: 16, gap: 10 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={c.text} />}
      renderItem={({ item: m }) => (
        <Pressable accessibilityRole="button" accessibilityLabel={`${m.read_at ? '' : 'Nieprzeczytana. '}${m.sender}: ${m.subject}`}
          onPress={() => { if (!m.read_at) markRead(m.id); router.push({ pathname: '/message', params: { id: String(m.id) } }); }}>
          <Card style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 5, backgroundColor: m.read_at ? 'transparent' : c.dots[0] }} />
            <View style={{ flex: 1, gap: 3 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <T muted size={13}>{m.sender}</T>
                <T muted size={13}>{new Date(m.created_at).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })}</T>
              </View>
              <T bold={!m.read_at} size={16}>{m.subject}</T>
              <T muted size={13} numberOfLines={2}>{m.body}</T>
            </View>
          </Card>
        </Pressable>
      )}
      ListEmptyComponent={failed
        ? <View style={{ gap: 12 }}><T>Nie udało się pobrać wiadomości.</T><Button title="Spróbuj ponownie" onPress={refresh} /></View>
        : messages ? <T muted>Nie masz żadnych wiadomości.</T> : <ActivityIndicator accessibilityLabel="Wczytuję" color={c.text} />} />
  );
}
