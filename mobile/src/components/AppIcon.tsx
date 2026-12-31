import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { APP_ICONS } from '../../../lib/app-icons.ts';
import { useTheme } from '@/lib/theme';
import Dots from './Dots';

const SIZE = 40;

// Ten sam znak co na stronie (components/AppIcon.tsx)
export default function AppIcon({ id }: { id: keyof typeof APP_ICONS }) {
  const c = useTheme();
  const { shape, dots, core } = APP_ICONS[id];
  return (
    <View style={{ width: SIZE, height: SIZE, borderRadius: Math.min(c.control, SIZE / 2), overflow: 'hidden', backgroundColor: c.brand }}>
      <View style={{ position: 'absolute', width: SIZE * 2, height: SIZE * 2, left: -SIZE / 2, top: -SIZE / 2, transform: [{ scale: 0.5 }] }}><Dots /></View>
      <Svg width={SIZE} height={SIZE} viewBox="6 6 52 52" style={{ position: 'absolute' }}>
        <Path d={shape} fill="#ffffff" />
        <Path d={dots} fill={c.brand} />
        {core && <Path d={core} fill="#ffffff" />}
      </Svg>
    </View>
  );
}
