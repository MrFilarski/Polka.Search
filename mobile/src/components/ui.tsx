import type { ReactNode } from 'react';
import { Pressable, Text, View, type TextProps, type ViewProps } from 'react-native';
import { useTheme } from '@/lib/theme';
import Dots from './Dots';

export function T({ muted, bold, size = 15, style, ...p }: TextProps & { muted?: boolean; bold?: boolean; size?: number }) {
  const c = useTheme();
  return <Text {...p} style={[{ color: muted ? c.text2 : c.text, fontSize: size, fontWeight: bold ? '700' : '400' }, style]} />;
}
// Nagłówek sekcji w kroju motywu, z jego kropkami
export function Heading({ children, size = 20 }: { children: ReactNode; size?: number }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {c.dots.map(color => <View key={color} style={{ width: c.dots.length > 1 ? 7 : 12, height: c.dots.length > 1 ? 7 : 12, borderRadius: 6, backgroundColor: c.outlineButtons ? 'transparent' : color, borderWidth: c.outlineButtons ? 2 : 0, borderColor: color }} />)}
      </View>
      <Text accessibilityRole="header" style={{ flex: 1, color: c.text, fontSize: size, fontWeight: '700', fontFamily: c.font, textTransform: c.upper ? 'uppercase' : 'none', letterSpacing: c.upper ? 1 : 0 }}>{children}</Text>
    </View>
  );
}
export function Card({ style, ...p }: ViewProps) {
  const c = useTheme();
  return <View {...p} style={[{ backgroundColor: c.card, borderColor: c.border, borderWidth: c.line, borderStyle: c.lineStyle, borderRadius: c.radius, padding: 14, gap: 6 }, style]} />;
}
export function Button({ title, label, onPress, disabled, secondary }: { title: string; label?: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  const c = useTheme();
  const hollow = secondary || c.outlineButtons;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: hollow ? c.card : c.accent, borderColor: secondary ? c.border : c.accent, borderWidth: Math.max(1, c.line), borderStyle: secondary ? c.lineStyle : 'solid', borderRadius: c.control, minHeight: 48, paddingHorizontal: 18, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.7 : 1 })}>
      <Text style={{ color: secondary ? c.text : hollow ? c.accent : c.onAccent, fontWeight: '600', fontSize: 15, textAlign: 'center', fontFamily: c.font, textTransform: c.upper ? 'uppercase' : 'none' }}>{title}</Text>
    </Pressable>
  );
}
// Pasek postępu z kropek
export function DotProgress({ value, label }: { value: number; label: string }) {
  const c = useTheme();
  return (
    <View accessible accessibilityLabel={label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {Array.from({ length: 10 }, (_, i) => {
        const color = c.dots[i % c.dots.length];
        const full = value * 10 >= i + 1;
        return <View key={i} style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: full ? color : c.border, backgroundColor: full ? color : 'transparent' }} />;
      })}
    </View>
  );
}
// Tło każdego ekranu: kolor motywu i delikatny wzór
export function Backdrop({ children }: { children: ReactNode }) {
  const c = useTheme();
  return <View style={{ flex: 1, backgroundColor: c.bg }}><Dots opacity={c.dots.length > 1 ? 0.18 : 0.09} tint={c.dots.length > 1 ? undefined : c.dots[0]} />{children}</View>;
}
export function useInputStyle() {
  const c = useTheme();
  return { minHeight: 48, color: c.text, backgroundColor: c.card, borderColor: c.border, borderWidth: Math.max(1, c.line), borderStyle: c.lineStyle, borderRadius: c.control, paddingHorizontal: 16 } as const;
}
