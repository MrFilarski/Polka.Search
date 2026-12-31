import { Pressable, StyleSheet, Text, View, type TextProps, type ViewProps } from 'react-native';
import { useTheme } from '@/lib/theme';

export function T({ muted, bold, size = 15, style, ...p }: TextProps & { muted?: boolean; bold?: boolean; size?: number }) {
  const c = useTheme();
  return <Text {...p} style={[{ color: muted ? c.text2 : c.text, fontSize: size, fontWeight: bold ? '700' : '400' }, style]} />;
}
export function Card({ style, ...p }: ViewProps) {
  const c = useTheme();
  return <View {...p} style={[{ backgroundColor: c.card, borderColor: c.border, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 14, gap: 6 }, style]} />;
}
export function Button({ title, onPress, disabled, secondary }: { title: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: secondary ? 'transparent' : c.accent, borderColor: secondary ? c.border : c.accent, borderWidth: 1, borderRadius: 10, minHeight: 48, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.7 : 1 })}>
      <Text style={{ color: secondary ? c.text : c.onAccent, fontWeight: '600', fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}
