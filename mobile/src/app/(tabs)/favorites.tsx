import { FlatList } from 'react-native';
import PlaceRow from '@/components/PlaceRow';
import { T } from '@/components/ui';
import { placeId, usePlaces } from '@/lib/favorites';

export default function Favorites() {
  const { favorites } = usePlaces();
  return (
    <FlatList data={favorites} keyExtractor={placeId} contentContainerStyle={{ padding: 16, gap: 10 }}
      renderItem={({ item }) => <PlaceRow place={item} showDistance={false} />}
      ListEmptyComponent={<T muted>Dotknij serca przy miejscu, żeby je tu zapisać.</T>} />
  );
}
