/**
 * A form that changes a record is often over that record's own page. A refresh while it is open, or at the same moment as
 * the way back, makes the router load the whole page again and leaves the form open. So a save there refreshes nothing by
 * itself (each app's `lib/changed.ts`), and the form calls `refreshAfterClose` before it closes.
 */
export const savesOver = (path: string): boolean => /\/(edit|move)$/.test(path);
