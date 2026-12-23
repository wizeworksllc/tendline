// D-131, the index page standard: a list's address and its pages, for the consultant app's lists.

/** How many rows a list page holds, as on the office lists. */
export const LIST_PAGE_SIZE = 25;

/**
 * A list's address with some of its query changed: an empty value takes that key off. `now` is what the
 * address holds; only filters, the view and the page belong there, never search words (a name in a URL is PHI).
 */
export function listHref(path: string, now: Record<string, string | undefined>, changes: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...now, ...changes })) if (v) query.set(k, v);
  return query.size ? `${path}?${query}` : path;
}

/** The page asked for, kept between 1 and the last page, and that page's rows. */
export function pageOf<T>(rows: T[], asked: string | null | undefined, size = LIST_PAGE_SIZE): { page: number; rows: T[] } {
  const last = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(last, Math.max(1, Number.parseInt(asked ?? "", 10) || 1));
  return { page, rows: rows.slice((page - 1) * size, page * size) };
}
