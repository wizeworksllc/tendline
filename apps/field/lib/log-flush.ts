// VISIT-27: Submit visit locks the service log, so what was just typed on it is
// saved first. The details card registers its save here; Submit visit calls it.
const savers = new Map<string, () => Promise<boolean>>();

/** Register a visit's save. Returns the call that takes it away again. */
export function onLogFlush(visitId: string, save: () => Promise<boolean>): () => void {
  savers.set(visitId, save);
  return () => {
    if (savers.get(visitId) === save) savers.delete(visitId);
  };
}

/** Save what is still unsaved on the visit's service log. False when it could not be saved. */
export const flushLog = async (visitId: string): Promise<boolean> => (await savers.get(visitId)?.()) ?? true;
