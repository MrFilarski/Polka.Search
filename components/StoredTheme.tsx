'use client';
import { useEffect } from 'react';

// Motyw wybrany w Polka.Search obowiązuje też na pozostałych stronach
export default function StoredTheme() {
  useEffect(() => { document.documentElement.classList.toggle('light-theme', localStorage.getItem('theme') === 'light'); }, []);
  return null;
}
