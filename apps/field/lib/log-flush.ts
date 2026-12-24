// VISIT-27, VISIT-29: Submit visit locks the service log, so what was just typed
// on it is saved first. The details and the location cards register their save
// here; Submit visit calls them all.

/** missing: saved, but the log can't be submitted yet, and the card has marked what is empty. */
export type FlushState = "saved" | "failed" | "missing";
type Save = () => Promise<FlushState>;
const savers = new Map<string, Set<Save>>();

/** Register one of a visit's saves. Returns the call that takes it away again. */
export function onLogFlush(visitId: string, save: Save): () => void {
  const all = savers.get(visitId) ?? new Set();
  savers.set(visitId, all.add(save));
  return () => {
    all.delete(save);
    if (!all.size && savers.get(visitId) === all) savers.delete(visitId);
  };
}

/** Save what is still unsaved on the visit's service log. The worst answer wins. */
export async function flushLog(visitId: string): Promise<FlushState> {
  const said = await Promise.all([...(savers.get(visitId) ?? [])].map((save) => save()));
  return said.includes("failed") ? "failed" : said.includes("missing") ? "missing" : "saved";
}
