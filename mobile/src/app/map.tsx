import { router } from 'expo-router';
import { useMemo } from 'react';
import { Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { T } from '@/components/ui';
import { useArea } from '@/lib/area';
import { usePlaces } from '@/lib/favorites';
import { mapHtml } from '@/lib/map-html';
import { useTheme } from '@/lib/theme';

const BASE = 'https://polka-search.vercel.app/';

export default function MapScreen() {
  const { coords } = useArea();
  const { onMap, select } = usePlaces();
  const theme = useTheme();
  const source = useMemo(() => ({ html: mapHtml(coords, onMap, theme), baseUrl: BASE }), [coords, onMap, theme]);
  return (
    <View style={{ flex: 1 }}>
      <WebView style={{ flex: 1 }} source={source} originWhitelist={['*']}
        onShouldStartLoadWithRequest={r => {
          if (r.url === BASE || r.url.startsWith('about:')) return true;
          if (/^https?:/.test(r.url)) Linking.openURL(r.url);
          return false;
        }}
        onMessage={e => { const p = onMap[Number(e.nativeEvent.data)]; if (p) { select(p); router.push('/place'); } }} />
      <T muted size={13} style={{ padding: 12 }}>Zielone: otwarte · szare: zamknięte · w kolorze motywu: brak godzin</T>
    </View>
  );
}
