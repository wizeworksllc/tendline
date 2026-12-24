/**
 * D-104, D-147: whether a page or an action matches what was typed. Every word typed must
 * be in its words (name, what it holds, more words), case and accents ignored,
 * so "millaje" and "Millaje" find the same page. Nothing typed matches all.
 */
export function matches(query: string, words: readonly string[]): boolean {
  const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const typed = fold(query).split(/\s+/).filter(Boolean);
  if (!typed.length) return true;
  const hay = fold(words.join(" "));
  return typed.every((w) => hay.includes(w));
}
