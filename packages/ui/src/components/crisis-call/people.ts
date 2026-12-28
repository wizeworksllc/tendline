// CRISIS-07: who "I answered a call" lists, and in what order. Pure, for the tests.

export interface CrisisCallPerson {
  id: string;
  name: string;
  /** Where they are: "Home, Madera", or the community partner. */
  detail: string;
  uci: string | null;
  /** On the reader's own team. */
  mine: boolean;
  /** Has a crisis plan to open. */
  plan: boolean;
}

/** Before anything is typed: enough to choose from, never the whole list. */
export const PEOPLE_FIRST = 5;
const PEOPLE_FOUND = 20;

/** The person whose page is open first, then the reader's own, then the rest, as they came. */
export function findPeople(people: readonly CrisisCallPerson[], typed: string, here: string | null): { shown: CrisisCallPerson[]; more: number } {
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const rank = (p: CrisisCallPerson) => (p.id === here ? 0 : p.mine ? 1 : 2);
  const found = people
    .filter((p) => {
      const hay = `${p.name} ${p.uci ?? ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => rank(a) - rank(b));
  const shown = found.slice(0, words.length ? PEOPLE_FOUND : PEOPLE_FIRST);
  return { shown, more: found.length - shown.length };
}
