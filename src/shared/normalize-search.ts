/** Lowercase without accents, so "credito" finds "Crédito" (Hermes-safe: no Unicode property escapes). */
export function normalizeSearch(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
