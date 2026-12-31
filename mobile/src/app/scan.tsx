import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { Button, Card, Heading, T } from '@/components/ui';
import { errorText, rpc, supabase } from '@/lib/supabase';

interface Reward { id: string; name: string; cost: number; wallet: 'local' | 'shared' }
interface Customer { name: string; local: number; shared: number; rewards: Reward[] }
interface Merchant { id: string; name: string }
const QR = /^polka:([0-9a-f-]{36})$/i;

export default function Scan() {
  const [permission, ask] = useCameraPermissions();
  const [merchants, setMerchants] = useState<Merchant[] | null>(null);
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [customer, setCustomer] = useState<{ token: string; data: Customer } | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false); // aparat zgłasza ten sam kod wiele razy na sekundę

  useEffect(() => {
    if (!supabase) { setMerchants([]); return; }
    supabase.from('merchant_staff').select('merchants(id, name)').then(({ data }) => {
      const list = (data ?? []).flatMap(r => r.merchants ?? []) as Merchant[];
      setMerchants(list);
      if (list.length === 1) setMerchant(list[0]);
    });
  }, []);

  const run = async (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await work(); } catch (e) { setCustomer(null); setResult(errorText(e)); }
    finally { lock.current = false; setBusy(false); }
  };
  const onScan = (value: string) => run(async () => {
    const token = QR.exec(value)?.[1];
    if (!token) { setResult('To nie jest kod Polka.Search.'); return; }
    setCustomer({ token, data: await rpc<Customer>('scan_customer', { p_token: token, p_merchant: merchant!.id }) });
  });
  const award = () => run(async () => {
    const r = await rpc<{ local: number; shared: number }>('award_visit', { p_token: customer!.token, p_merchant: merchant!.id });
    setCustomer(null); setResult(`Dodano ${r.local} pkt w lokalu i ${r.shared} pkt wspólnych.`);
  });
  const redeem = (reward: Reward) => run(async () => {
    await rpc('redeem_reward', { p_token: customer!.token, p_merchant: merchant!.id, p_reward: reward.id });
    setCustomer(null); setResult(`Wydaj nagrodę: ${reward.name}`);
  });

  if (!merchants || !permission) return <ActivityIndicator accessibilityLabel="Wczytuję" style={{ marginTop: 40 }} />;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      {merchants.length === 0 ? <T>To konto nie jest przypisane do żadnego lokalu.</T>
        : !merchant ? <><T bold>Wybierz lokal</T>{merchants.map(m => <Button key={m.id} secondary title={m.name} onPress={() => setMerchant(m)} />)}</>
        : result ? <><Heading>{result}</Heading><Button title="Skanuj następny kod" onPress={() => setResult(null)} /></>
        : customer ? (
          <>
            <Card><Heading>{customer.data.name}</Heading><T muted>{customer.data.local} pkt w lokalu · {customer.data.shared} wspólnych</T></Card>
            <Button title="Dodaj punkty za wizytę" disabled={busy} onPress={award} />
            {customer.data.rewards.length > 0 && <T bold>Wymień na nagrodę</T>}
            {customer.data.rewards.map(r => (
              <Button key={r.id} secondary title={`${r.name} · ${r.cost} pkt ${r.wallet === 'shared' ? 'wspólnych' : ''}`} disabled={busy || customer.data[r.wallet] < r.cost} onPress={() => redeem(r)} />
            ))}
            <Button secondary title="Anuluj" onPress={() => setCustomer(null)} />
          </>
        ) : !permission.granted ? <><T>Potrzebny jest dostęp do aparatu, żeby zeskanować kod klienta.</T><Button title="Zezwól na aparat" onPress={ask} /></>
        : (
          <>
            <T bold>{merchant.name}</T>
            <View style={{ height: 380, borderRadius: 16, overflow: 'hidden' }}>
              <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={busy ? undefined : ({ data }) => onScan(data)} />
            </View>
            <T muted>Skieruj aparat na kod w telefonie klienta.</T>
          </>
        )}
    </ScrollView>
  );
}
