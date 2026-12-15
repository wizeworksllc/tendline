// PORTAL-04: removing a shift, then Undo. Kept apart from the screen so the steps can be tested without a browser.
import type { PortalShift, PortalShiftInput } from "@tendline/contracts";
import type { PortalWords } from "@tendline/i18n";
import type { ShiftResult } from "../actions";

/** Long enough to read the toast and reach Undo, as the row undo gives (components.md). */
export const UNDO_MS = 8_000;

/** The parts of Silica's toast manager the flow uses. */
export interface Toasts {
  add(toast: { title: string; type?: "error"; timeout?: number; actionProps?: { children: string; onClick: () => void } }): string;
  close(id: string): void;
}

export interface RemoveSteps {
  remove: (id: string) => Promise<ShiftResult>;
  restore: (input: PortalShiftInput) => Promise<ShiftResult>;
  toast: Toasts;
  /** Goes to a page. */
  go: (href: string) => void;
  /** The roster view the shift was opened from, at its day. */
  back: string;
  /** Reads the page shown again. */
  refresh: () => void;
  t: PortalWords;
}

/**
 * Removes a shift. Done: goes back to the roster view it was opened from and says "Shift removed" with Undo, which adds the same shift again.
 * Refused: says why, for the dialog to show, and stays.
 */
export async function removeWithUndo(shift: PortalShift, s: RemoveSteps): Promise<string | null> {
  const out = await s.remove(shift.id);
  if (!out.ok) return out.message ?? s.t.shiftRemoveFailed;
  s.go(s.back);
  const input: PortalShiftInput = { personId: shift.personId, facilityId: shift.facilityId, start: shift.start, end: shift.end };
  // Undo closes its own toast first, so "Shift removed · Undo" does not stay beside "Shift put back".
  const id: string = s.toast.add({ title: s.t.shiftRemoved, timeout: UNDO_MS, actionProps: { children: s.t.undo, onClick: () => { s.toast.close(id); void putBack(input, s); } } });
  return null;
}

/** Undo: the shift goes back on the roster, unless someone took that time meanwhile; then the toast says why and stays. */
async function putBack(input: PortalShiftInput, s: RemoveSteps): Promise<void> {
  const out = await s.restore(input);
  if (!out.ok) {
    s.toast.add({ title: out.message ?? s.t.shiftSaveFailed, type: "error", timeout: 0 });
    return;
  }
  s.toast.add({ title: s.t.shiftBack });
  s.refresh();
}
