import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/lib/theme';
import { addMonths, localDay, monthGrid } from '../../../lib/calendar.ts';
import { Button, Heading, T } from './ui';

const WEEKDAYS = ['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd'];
export const showDay = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00`).toLocaleDateString('pl-PL', options);
export const LONG_DAY: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };

export default function MonthGrid({ selected, onSelect, count = () => 0, min }: {
  selected: string; onSelect: (day: string) => void; count?: (day: string) => number; min?: string;
}) {
  const c = useTheme();
  const [month, setMonth] = useState(selected.slice(0, 7));
  const today = localDay(new Date());
  const grid = monthGrid(month);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}><Heading size={18}>{showDay(`${month}-01`, { month: 'long', year: 'numeric' })}</Heading></View>
        <Button secondary label="Poprzedni miesiąc" title="‹" onPress={() => setMonth(addMonths(month, -1))} />
        <Button secondary label="Następny miesiąc" title="›" onPress={() => setMonth(addMonths(month, 1))} />
      </View>
      <View style={{ flexDirection: 'row' }}>{WEEKDAYS.map(d => <T key={d} muted size={12} style={{ flex: 1, textAlign: 'center' }}>{d}</T>)}</View>
      {Array.from({ length: grid.length / 7 }, (_, w) => (
        <View key={w} style={{ flexDirection: 'row', gap: 4 }}>
          {grid.slice(w * 7, w * 7 + 7).map(day => {
            const n = count(day), active = day === selected, off = !!min && day < min;
            const color = active ? c.onAccent : c.text;
            return (
              <Pressable key={day} testID={day} accessibilityRole="button" accessibilityState={{ selected: active, disabled: off }} disabled={off}
                accessibilityLabel={`${showDay(day, LONG_DAY)}${n ? `, wydarzenia: ${n}` : ''}`} onPress={() => { onSelect(day); setMonth(day.slice(0, 7)); }}
                style={{ flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: Math.min(c.control, 23), borderWidth: Math.max(1, c.line), borderColor: active || day === today ? c.accent : 'transparent', backgroundColor: active ? c.accent : 'transparent', opacity: off || (!active && !day.startsWith(month)) ? 0.4 : 1 }}>
                <T bold={active || day === today} style={{ color }}>{Number(day.slice(8))}</T>
                <View style={{ flexDirection: 'row', gap: 3, height: 5 }}>
                  {Array.from({ length: Math.min(n, 3) }, (_, i) => <View key={i} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: active ? c.onAccent : c.dots[i % c.dots.length] }} />)}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
