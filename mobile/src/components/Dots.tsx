import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { THEMES, useThemeChoice } from '@/lib/theme';

// Wzór w kropki wybranego (lub podanego) motywu; rodzic musi mieć overflow: 'hidden'
export default function Dots({ themeId }: { themeId?: string }) {
  const { id } = useThemeChoice();
  const t = THEMES.find(x => x.id === (themeId ?? id)) ?? THEMES[0];
  const { width, height, dots } = t.pattern;
  const ref = `dots-${t.id}`;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={ref} patternUnits="userSpaceOnUse" width={width} height={height}>
            {dots.map(([x, y, r, color, ring], i) => ring
              ? <Circle key={i} cx={x} cy={y} r={r} fill="none" stroke={color} strokeWidth={ring} />
              : <Circle key={i} cx={x} cy={y} r={r} fill={color} />)}
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${ref})`} />
      </Svg>
    </View>
  );
}
