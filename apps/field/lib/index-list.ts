// D-131, the index page standard: a list's address, for the consultant app's lists.

/**
 * A list's address with some of its query changed: an empty value takes that key off. `now` is what the
 * address holds; only filters, the view and the page belong there, never search words (a name in a URL is PHI).
 */
export function listHref(path: string, now: Record<string, string | undefined>, changes: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...now, ...changes })) if (v) query.set(k, v);
  return query.size ? `${path}?${query}` : path;
}
