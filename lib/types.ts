export interface SearchResult {
  type: 'Business' | 'Event';
  name: string;
  description: string;
  category: string;
  address: string;
  distance: number;
  eventDate?: string;
  tags: string[];
  image?: string;
  lat?: number;
  lon?: number;
  phone?: string;
  website?: string;
  openingHours?: string;
  isOpen?: boolean;      // undefined = brak danych o godzinach
  hoursToday?: string;
}
