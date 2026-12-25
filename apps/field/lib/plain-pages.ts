/**
 * D-152: a link to a record opens it over the page it was pressed on (`app/@panel`, `app/@modal`). These pages have an
 * address of the same shape and are pages of their own, so their files are one folder deeper, in `~`, which no record's
 * address matches. The address people see does not change.
 */
export const PLAIN_PAGES = ["/notes/new", "/time/mileage"]; // slop-ok: this app's own paths

const TASK = /^\/tasks\/[^/]+$/;
const TASKS = /^\/tasks(\/~)?(\/[^/]+)?$/;
const LOG = /^\/visits\/[^/]+\/service-log$/;
/** A visit's own screens. Each is over once it is done, so its service log never opens on top of one. */
const VISIT = /^\/visits\/(~\/)?[^/]+\/(service-log|check-in|check-in\/manual|check-out|note|run)$/;

/**
 * Where a page's files are, or null when they are at its address. `from`: the page the link is on; null when the address
 * was opened by itself, or its page is read again. On Tasks a task opens in its own place beside the list (D-137). A
 * service log opened from the visit it is about is beside Service logs.
 */
export function plainPage(path: string, from: string | null): string | null {
  const at = from?.split("?")[0] ?? null;
  if (TASK.test(path) && path !== "/tasks/new" && (at === null || TASKS.test(at))) return path.replace("/tasks/", "/tasks/~/");
  if (LOG.test(path) && (at === null || VISIT.test(at))) return path.replace("/visits/", "/visits/~/");
  return PLAIN_PAGES.includes(path) ? path.replace(/\/([^/]+)$/, "/~/$1") : null;
}
