import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image, Pressable, View } from 'react-native';
import type { Place } from '@/lib/api';
import { usePlaces } from '@/lib/favorites';
import { useTheme } from '@/lib/theme';
import { Card, T } from './ui';

export default function PlaceRow({ place, showDistance = true }: { place: Place; showDistance?: boolean }) {
  const c = useTheme();
  const { select, toggle, isFavorite } = usePlaces();
  const fav = isFavorite(place);
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Pressable accessibilityRole="button" style={{ flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center' }}
        onPress={() => { select(place); router.push('/place'); }}>
        {place.image && <Image source={{ uri: place.image }} style={{ width: 64, height: 64, borderRadius: Math.min(c.radius, 32), backgroundColor: c.border }} />}
        <View style={{ flex: 1, gap: 2 }}>
          <T bold numberOfLines={2}>{place.name}</T>
          <T muted size={13}>{place.category}{showDistance ? ` · ${place.distance.toFixed(2)} km` : ''}</T>
          {place.isOpen !== undefined && <T size={13} style={{ color: place.isOpen ? c.open : c.closed }}>{place.isOpen ? 'Otwarte' : 'Zamknięte'}</T>}
        </View>
      </Pressable>
      <Pressable hitSlop={12} accessibilityRole="button" accessibilityLabel={fav ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'} onPress={() => toggle(place)}>
        <Ionicons name={fav ? 'heart' : 'heart-outline'} size={24} color={fav ? c.dots[0] : c.text2} />
      </Pressable>
    </Card>
  );
}
