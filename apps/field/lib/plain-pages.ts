/**
 * D-152: a link to a record opens it over the page it was pressed on (`app/@panel`, `app/@modal`). These pages have an
 * address of the same shape and are pages of their own, so their files are one folder deeper, in `~`, which no record's
 * address matches. The address people see does not change.
 */
export const PLAIN_PAGES = ["/notes/new", "/time/mileage", "/visits/week", "/visits/month"]; // slop-ok: this app's own paths

const TASK = /^\/tasks\/[^/]+$/;
const TASKS = /^\/tasks(\/~)?(\/[^/]+)?$/;
const VISIT = /^\/visits\/(?!new$|usage$|week$|month$)[^/]+$/;
/** A visit beside Visits, and a visit's own screens. Each screen is over once it is done, so the visit never opens on top of one. */
const VISIT_SCREEN = /^\/visits\/(~\/(?!week$|month$)[^/]+|(~\/)?[^/]+\/(change|check-in|check-in\/manual|check-out|note|run))$/;

/**
 * Where a page's files are, or null when they are at its address. `from`: the page the link is on; null when the address
 * was opened by itself, or its page is read again. On Tasks a task opens in its own place beside the list (D-137). A
 * visit opened from one of its own screens is beside Visits (D-169).
 */
export function plainPage(path: string, from: string | null): string | null {
  const at = from?.split("?")[0] ?? null;
  if (TASK.test(path) && path !== "/tasks/new" && (at === null || TASKS.test(at))) return path.replace("/tasks/", "/tasks/~/");
  if (VISIT.test(path) && (at === null || VISIT_SCREEN.test(at))) return path.replace("/visits/", "/visits/~/");
  return PLAIN_PAGES.includes(path) ? path.replace(/\/([^/]+)$/, "/~/$1") : null;
}

/** D-172: the records that open in the side panel, the folders of `app/@panel` (test/open-over.test.ts). */
export const PANEL_RECORDS = [ // slop-ok: this app's own paths
  "/library/questions/[id]",
  "/notes/[id]",
  "/sessions/[id]",
  "/tasks/[id]",
  "/time/[id]",
  "/visits/[id]",
  "/visits/usage/[id]",
];
const RECORD = new RegExp(`^(${PANEL_RECORDS.map((p) => p.replace(/\[\w+\]/g, "(?!new(/|$))[^/]+")).join("|")})$`);

/** A link to this address opens a record in the side panel. */
export const opensPanel = (path: string): boolean => RECORD.test(path) && !PLAIN_PAGES.includes(path);
