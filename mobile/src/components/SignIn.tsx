import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import { Button, T } from './ui';

export default function SignIn({ title = 'Zaloguj się, żeby zbierać punkty' }: { title?: string }) {
  const c = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async (register: boolean) => {
    if (!supabase) return;
    setBusy(true); setMessage(null);
    const cred = { email: email.trim(), password };
    try {
      const { data, error } = register ? await supabase.auth.signUp(cred) : await supabase.auth.signInWithPassword(cred);
      if (error) setMessage(register ? 'Nie udało się założyć konta. Sprawdź e-mail i hasło.' : 'Nieprawidłowy e-mail lub hasło albo konto niepotwierdzone.');
      else if (!data.session) setMessage('Wysłaliśmy link potwierdzający. Kliknij go, a potem się zaloguj.');
    } catch { setMessage('Brak połączenia. Spróbuj ponownie.'); }
    finally { setBusy(false); }
  };
  const input = { minHeight: 48, color: c.text, backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14 };
  const invalid = busy || !email.includes('@') || password.length < 8;
  return (
    <View style={{ gap: 12 }}>
      <T bold size={20}>{title}</T>
      <TextInput style={input} value={email} onChangeText={setEmail} placeholder="E-mail" accessibilityLabel="E-mail" placeholderTextColor={c.text2} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <TextInput style={input} value={password} onChangeText={setPassword} placeholder="Hasło (min. 8 znaków)" accessibilityLabel="Hasło" placeholderTextColor={c.text2} secureTextEntry autoComplete="password" />
      {message && <T>{message}</T>}
      <Button title="Zaloguj się" disabled={invalid} onPress={() => submit(false)} />
      <Button secondary title="Załóż konto" disabled={invalid} onPress={() => submit(true)} />
    </View>
  );
}
