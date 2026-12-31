import type { SearchResult } from './types';

// Nigdy window.location.href: adres strony może zawierać położenie użytkownika
export async function shareResult(result: SearchResult) {
  const text = `${result.name} – ${result.address}`;
  if (navigator.share) {
    await navigator.share({ title: result.name, text, url: window.location.origin }).catch(() => {});
  } else {
    await navigator.clipboard.writeText(text).catch(() => {});
  }
}
