import type { Session } from '@supabase/supabase-js';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Switch, TextInput, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import SignIn from '@/components/SignIn';
import Dots from '@/components/Dots';
import { Button, Card, DotProgress, Heading, T } from '@/components/ui';
import { errorText, rpc, supabase, useSession } from '@/lib/supabase';
import { nextTheme, useTheme } from '@/lib/theme';

interface Balance { merchant_id: string | null; merchant_name: string | null; wallet: 'local' | 'shared'; balance: number }
interface Visit { id: number; place_name: string; points: number; created_at: string }
interface Rank { place: number; display_name: string; title: string | null; visits: number; is_me: boolean }

export default function Points() {
  const { session, ready } = useSession();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
      {!supabase ? <T muted>Punkty pojawią się wkrótce.</T>
        : !ready ? <ActivityIndicator accessibilityLabel="Wczytuję" />
        : session ? <Wallet session={session} /> : <SignIn />}
    </ScrollView>
  );
}

function Wallet({ session }: { session: Session }) {
  const c = useTheme();
  const uid = session.user.id;
  const [qr, setQr] = useState<{ token: string; until: number } | null>(null);
  const [left, setLeft] = useState(0);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [title, setTitle] = useState<string | null>(null);
  const [ranking, setRanking] = useState<Rank[]>([]);
  const [points, setPoints] = useState(0);
  const [hasPartners, setHasPartners] = useState(false);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [isStaff, setIsStaff] = useState(false);
  const [name, setName] = useState('');
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [mine, b, r, profile, staff, partners, history] = await Promise.all([
        rpc<number>('my_points'), rpc<Balance[]>('my_balances'), rpc<Rank[]>('monthly_ranking'),
        supabase!.from('profiles').select('title').maybeSingle(),
        supabase!.from('merchant_staff').select('merchant_id').limit(1),
        supabase!.from('merchants').select('id').limit(1),
        supabase!.from('checkins').select('id, place_name, points, created_at').order('created_at', { ascending: false }).limit(10),
      ]);
      setPoints(mine); setVisits(history.data ?? []); setHasPartners(!!partners.data?.length); setBalances(b); setTitle(profile.data?.title ?? null); setRanking(r); setIsStaff(!!staff.data?.length);
    } catch (e) { setMessage(errorText(e)); }
  }, []);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  useEffect(() => {
    supabase!.from('profiles').select('display_name, show_in_ranking').eq('user_id', uid).maybeSingle()
      .then(({ data }) => { if (data) { setName(data.display_name); setVisible(data.show_in_ranking); } });
  }, [uid]);

  useEffect(() => {
    if (!qr) return;
    const tick = () => {
      const s = Math.ceil((qr.until - Date.now()) / 1000);
      setLeft(Math.max(0, s));
      if (s <= 0) { setQr(null); refresh(); }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [qr, refresh]);

  const showQr = async () => {
    setMessage(null);
    try {
      const [row] = await rpc<{ token: string }[]>('create_qr_token');
      // Odliczamy od teraz, bo zegar w telefonie może się różnić od serwera
      setQr({ token: row.token, until: Date.now() + 115_000 });
    } catch (e) { setMessage(errorText(e)); }
  };
  const saveProfile = async (show: boolean) => {
    if (name.trim().length < 2) { setMessage('Wpisz nazwę, minimum 2 znaki.'); return; }
    const { error } = await supabase!.from('profiles').upsert({ user_id: uid, display_name: name.trim(), show_in_ranking: show });
    setMessage(error ? 'Nie udało się zapisać profilu.' : 'Zapisano.');
    if (!error) { setVisible(show); refresh(); }
  };

  const deleteAccount = () => Alert.alert('Usunąć konto?', 'Znikną też Twoje punkty, tytuły i historia wizyt. Tego nie da się cofnąć.', [
    { text: 'Anuluj', style: 'cancel' },
    { text: 'Usuń konto', style: 'destructive', onPress: async () => {
      try { await rpc('delete_my_account'); await supabase!.auth.signOut({ scope: 'local' }); }
      catch (e) { setMessage(errorText(e)); }
    } },
  ]);

  const next = nextTheme(points);
  const shared = balances.find(b => b.wallet === 'shared')?.balance ?? 0;
  return (
    <>
      <View style={{ padding: 18, borderRadius: c.radius, overflow: 'hidden', backgroundColor: c.brand, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Dots />
        <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: c.bg, borderWidth: 4, borderColor: c.dots[0], alignItems: 'center', justifyContent: 'center' }}>
          <T bold size={34} style={{ fontFamily: c.font }}>{(name.trim()[0] ?? '?').toUpperCase()}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T bold size={20} numberOfLines={1} style={{ color: '#ffffff', fontFamily: c.font }}>{name.trim() || 'Twój profil'}</T>
          {title && <T bold size={15} style={{ color: '#ffffff' }}>{title}</T>}
          <T bold size={30} style={{ color: '#ffffff', fontFamily: c.font }}>{points} pkt</T>
        </View>
      </View>
      <Button title={title ? 'Zmień tytuł' : 'Wybierz tytuł'} onPress={() => router.push('/titles')} />
      <Card>
        {next && (
          <View style={{ gap: 6, marginVertical: 6 }}>
            <DotProgress value={points / next.points} label={`Postęp do motywu ${next.name}: ${points} z ${next.points} punktów`} />
            <T muted size={13}>Jeszcze {next.points - points} pkt do motywu „{next.name}”</T>
          </View>
        )}
        <T muted>Wejdź w miejsce na liście Miejsca i dotknij „Jestem tutaj”. Dostaniesz 5 punktów, do 5 miejsc dziennie.</T>
      </Card>
      <Button secondary title="Motywy aplikacji" onPress={() => router.push('/themes')} />
      {message && <T>{message}</T>}

      {/* Kod QR i nagrody pojawią się same, gdy dołączy pierwszy lokal */}
      {hasPartners && <>
      <Card style={{ alignItems: 'center', gap: 12 }}>
        {qr ? (
          <>
            <View style={{ backgroundColor: '#ffffff', padding: 16, borderRadius: 12 }}><QRCode value={`polka:${qr.token}`} size={220} /></View>
            <T muted>Pokaż obsłudze. Kod ważny jeszcze {left} s</T>
            <Button secondary title="Gotowe" onPress={() => { setQr(null); refresh(); }} />
          </>
        ) : <Button title="Pokaż mój kod QR" onPress={showQr} />}
      </Card>
      <Card><T muted size={13}>Punkty wspólne</T><T bold size={32}>{shared}</T></Card>
      {balances.filter(b => b.wallet === 'local').map(b => (
        <Card key={b.merchant_id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T>{b.merchant_name}</T><T bold>{b.balance} pkt</T></Card>
      ))}
      </>}

      {visits.length > 0 && <Heading size={18}>Ostatnie wizyty</Heading>}
      {visits.map(v => (
        <View key={v.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <T style={{ flex: 1 }}>{v.place_name}</T>
          <T muted>{new Date(v.created_at).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })} · +{v.points}</T>
        </View>
      ))}

      <Heading size={18}>Ranking miesiąca (wizyty)</Heading>
      {ranking.length === 0 && <T muted>Nikt jeszcze nie dołączył.</T>}
      {ranking.map((r, i) => <T key={i} bold={r.is_me}>{r.place}. {r.display_name}{r.title ? `, ${r.title}` : ''} · {r.visits}</T>)}
      <Card>
        <TextInput value={name} onChangeText={setName} maxLength={30} placeholder="Twoja nazwa" accessibilityLabel="Twoja nazwa" placeholderTextColor={c.text2} style={{ color: c.text, minHeight: 44 }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T style={{ flex: 1 }}>Pokazuj mnie w rankingu</T><Switch trackColor={{ false: c.border, true: c.brand }} thumbColor="#ffffff" value={visible} onValueChange={saveProfile} accessibilityLabel="Pokazuj mnie w rankingu" />
        </View>
        <Button secondary title="Zapisz nazwę" onPress={() => saveProfile(visible)} />
      </Card>

      {isStaff && <Button title="Panel lokalu: skanuj klienta" onPress={() => router.push('/scan')} />}
      <Button secondary title="Wyloguj" onPress={() => { supabase!.auth.signOut({ scope: 'local' }); }} />
      <Button secondary title="Usuń konto" onPress={deleteAccount} />
    </>
  );
}
