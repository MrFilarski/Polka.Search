import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import { Button, Heading, T, useInputStyle } from './ui';

export default function SignIn({ title = 'Zaloguj się, żeby zbierać punkty' }: { title?: string }) {
  const c = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async () => {
    if (!supabase) return;
    setBusy(true); setMessage(null);
    const address = email.trim();
    try {
      const { error } = sent
        ? await supabase.auth.verifyOtp({ email: address, token: code.trim(), type: 'email' })
        : await supabase.auth.signInWithOtp({ email: address });
      if (error) setMessage(sent ? 'Kod jest nieprawidłowy albo wygasł.' : 'Nie udało się wysłać kodu. Sprawdź adres i spróbuj ponownie za minutę.');
      else if (!sent) { setCode(''); setSent(true); }
    } catch { setMessage('Brak połączenia. Spróbuj ponownie.'); }
    finally { setBusy(false); }
  };
  const input = useInputStyle();
  return (
    <View style={{ gap: 12 }}>
      <Heading>{title}</Heading>
      {sent ? (
        <>
          <T muted>Kod wysłaliśmy na {email.trim()}.</T>
          <TextInput style={input} value={code} onChangeText={setCode} placeholder="Kod z e-maila" accessibilityLabel="Kod z e-maila" placeholderTextColor={c.text2} keyboardType="number-pad" autoComplete="one-time-code" />
        </>
      ) : (
        <>
          <T muted>Jedno konto Polka w aplikacji i na stronie. Bez hasła: wyślemy Ci kod.</T>
          <TextInput style={input} value={email} onChangeText={setEmail} placeholder="E-mail" accessibilityLabel="E-mail" placeholderTextColor={c.text2} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        </>
      )}
      {message && <T>{message}</T>}
      <Button title={sent ? 'Zaloguj się' : 'Wyślij kod'} disabled={busy || (sent ? !/^\d{6,10}$/.test(code.trim()) : !email.includes('@'))} onPress={submit} />
      {sent && <Button secondary title="Zmień adres lub wyślij nowy kod" disabled={busy} onPress={() => { setSent(false); setMessage(null); }} />}
    </View>
  );
}
