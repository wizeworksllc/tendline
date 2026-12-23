/** Up to two letters for an agency or person tile: "T&K" gives "TK", "Harbor Behavioral (Demo)" gives "HB". */
export function initials(shortName: string | null, name: string): string {
  const short = (shortName ?? "").replace(/[^\p{L}]/gu, "");
  if (short.length >= 1 && short.length <= 3) return short.toUpperCase().slice(0, 2);
  const words = name.replace(/\([^()]*\)/g, "").split(/\s+/).filter((w) => /\p{L}/u.test(w));
  return words.slice(0, 2).map((w) => w.match(/\p{L}/u)?.[0] ?? "").join("").toUpperCase();
}
