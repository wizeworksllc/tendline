/**
 * CONTENT-02 (F21): the News and library list shows pinned items first. The
 * rest keep the API's newest-first order, because the sort is stable.
 */
export function pinnedFirst<T extends { pinned: boolean }>(items: T[]): T[] {
  return [...items].sort((a, b) => Number(b.pinned) - Number(a.pinned));
}
