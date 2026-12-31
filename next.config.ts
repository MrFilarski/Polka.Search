import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === 'development';

const nextConfig: NextConfig = {
  // Notatki nie wysyłają nic na zewnątrz: przeglądarka zablokuje połączenie, nawet gdyby kod próbował.
  // Nagłówek działa tylko przy pełnym wczytaniu strony, dlatego do /notes prowadzi zwykły <a>, nie <Link>.
  headers: async () => [{
    source: '/notes',
    headers: [
      { key: 'Content-Security-Policy', value: `default-src 'self'; script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'` },
      { key: 'Referrer-Policy', value: 'no-referrer' },
    ],
  }],
};

export default nextConfig;
