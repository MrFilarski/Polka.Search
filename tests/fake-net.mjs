// Ładowane przed serwerem Next w testach. Zewnętrzne serwisy bywają niedostępne, więc odpowiada za nie stały zestaw miejsc.
const place = (id, name, tags, shift) => ({ type: 'node', id, lat: 52.1741 + shift, lon: 20.9962, tags: { name, ...tags } });
const PLACES = [
  place(1, 'Apteka Testowa', { amenity: 'pharmacy' }, 0.001),
  place(2, 'Zdrowit', { amenity: 'pharmacy' }, 0.002),
  place(3, 'Bistro Testowe', { amenity: 'restaurant', cuisine: 'polish' }, 0.003),
  place(4, 'Żabka', { shop: 'convenience' }, 0.004),
];

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (['localhost', '127.0.0.1'].includes(url.hostname)) return realFetch(input, init);
  if (url.hostname.startsWith('overpass')) return Response.json({ elements: PLACES });
  return new Response('', { status: 503 });
};
