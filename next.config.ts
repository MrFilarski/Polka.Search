import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === 'development';

const nextConfig: NextConfig = {
  // Mały obraz na własny serwer (deploy/Dockerfile). Vercel tego nie potrzebuje.
  output: process.env.STANDALONE ? 'standalone' : undefined,
  // Notatki, kalendarz i dysk nie wysyłają nic na zewnątrz: przeglądarka zablokuje połączenie, nawet gdyby kod próbował.
  // `blob:` to odszyfrowany podgląd pliku z pamięci tej karty. Nagłówek działa tylko przy pełnym wczytaniu strony, dlatego
  // z publicznych stron prowadzi tam zwykły <a>, nie <Link>.
  headers: async () => [{
    source: '/:path*',
    headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), payment=(), geolocation=(self)' },
    ],
  }, {
    source: '/:app(notes|calendar|drive)',
    headers: [
      { key: 'Content-Security-Policy', value: `default-src 'self'; script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'` },
      { key: 'Referrer-Policy', value: 'no-referrer' },
    ],
  }],
};

export default nextConfig;
