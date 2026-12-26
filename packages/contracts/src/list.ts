// PLAT-08 (D-155): how a list is paged and sorted, the same in every app: ?size=, ?page= and ?sort=.

/** How many rows a page can have. The first is what a list starts with. */
export const LIST_SIZES = [10, 25, 50, 100] as const;
export type ListSize = (typeof LIST_SIZES)[number];

/** ?size=; a value that is not a choice gives the first one. */
export const listSize = (asked: string | null | undefined): ListSize => LIST_SIZES.find((n) => String(n) === asked) ?? LIST_SIZES[0];

/** What a list is sorted by. In an address it is the key, with a minus in front when it runs from last to first: `-visit`. */
export interface ListSort<K extends string = string> {
  key: K;
  down: boolean;
}

/** ?sort=, when it names one of `keys`; if not, `start`. */
export function listSort<K extends string>(asked: string | null | undefined, keys: readonly K[], start: string): ListSort<K> {
  const read = (v: string): ListSort<K> | null => {
    const down = v.startsWith("-");
    const key = keys.find((k) => k === (down ? v.slice(1) : v));
    return key ? { key, down } : null;
  };
  return read(asked ?? "") ?? read(start) ?? { key: keys[0]!, down: false };
}
export const sortValue = (s: ListSort): string => `${s.down ? "-" : ""}${s.key}`;
