// D-131: how the search of a list the page loads whole reads its rows. Pure, so the test can hold made-up rows.

/** Every word typed is somewhere in the text, in any case. Nothing typed matches every row. */
export function rowMatches(text: string, q: string): boolean {
  const words = q.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const s = text.toLocaleLowerCase();
  return words.every((w) => s.includes(w));
}
