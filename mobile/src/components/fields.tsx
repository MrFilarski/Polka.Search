import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useTheme } from '@/lib/theme';
import MonthGrid, { showDay } from './MonthGrid';
import { Button, Card, T, useInputStyle } from './ui';

// 1830 → 18:30, żeby nie szukać dwukropka na klawiaturze numerycznej
const typeTime = (s: string) => { const d = s.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, -2)}:${d.slice(-2)}` : d; };
export function parseTime(s: string): string | null {
  if (!s) return '';
  const m = s.match(/^(\d{1,2})(?::(\d\d))?$/);
  return m && Number(m[1]) < 24 && Number(m[2] ?? 0) < 60 ? `${m[1].padStart(2, '0')}:${m[2] ?? '00'}` : null;
}

export function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (s: string) => void }) {
  const c = useTheme();
  const input = useInputStyle();
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <T muted size={13}>{label}</T>
      <TextInput style={input} value={value} onChangeText={s => onChange(typeTime(s))} keyboardType="number-pad" placeholder="np. 18:30" placeholderTextColor={c.text2} accessibilityLabel={label} />
    </View>
  );
}

// empty: napis przy braku daty; bez niego daty nie da się wyczyścić
export function DayField({ label, value, onChange, min, fallback, empty }: { label: string; value: string; onChange: (day: string) => void; min?: string; fallback?: string; empty?: string }) {
  const [picking, setPicking] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T muted size={13}>{label}</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Button secondary title={value ? showDay(value, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : empty ?? ''} onPress={() => setPicking(!picking)} /></View>
        {empty && !!value && <Button secondary title="Wyczyść" onPress={() => onChange('')} />}
      </View>
      {picking && <Card><MonthGrid selected={value || fallback!} min={min} onSelect={d => { onChange(d); setPicking(false); }} /></Card>}
    </View>
  );
}

export function Chips<V>({ options, selected, onPress }: { options: [V, string][]; selected: (v: V) => boolean; onPress: (v: V) => void }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(([v, label], i) => {
        const on = selected(v);
        return (
          <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onPress(v)}
            style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: c.control, borderWidth: Math.max(1, c.line), borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accent : c.card }}>
            <T size={14} style={{ color: on ? c.onAccent : c.text }}>{label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}
