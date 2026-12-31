import type { BookedVisit, VisitGroupInput, VisitInput, VisitSeriesInput } from "@tendline/contracts";

/** What the form sends: a new visit, a weekly set of them, a day of them at one location (VISIT-38), or changes to one or to that day. */
export type VisitSend =
  | { path: "/visits"; method: "POST"; body: VisitInput }
  | { path: "/visits/series"; method: "POST"; body: VisitSeriesInput }
  | { path: "/visits/groups"; method: "POST"; body: VisitGroupInput }
  | { path: `/visits/groups/${string}`; method: "PATCH"; body: VisitGroupInput }
  | { path: `/visits/${string}`; method: "PATCH"; body: VisitInput };

const ID = "[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const PATH = new RegExp(`^/visits(/series|/groups|/groups/${ID}|/${ID})?$`, "i");
const NEW = new Set(["/visits", "/visits/series", "/visits/groups"]);
/** What came from the browser, only if it is one of the things this form sends. */
export function visitRequest(what: VisitSend): { path: string; init: { method: string; body: string } } {
  if (!PATH.test(what.path) || what.method !== (NEW.has(what.path) ? "POST" : "PATCH")) throw new Error("Not a visit to save");
  return { path: what.path, init: { method: what.method, body: JSON.stringify(what.body) } };
}

/** The answer. `made`: how many visits were booked; `id`: the visit, or the first one. */
export type VisitAnswer =
  | { ok: true; id: string; made: number }
  /** Put this right first. */
  | { ok: false; error: string }
  /** AUTH-05, SCHED-02: read this, then send again with `acknowledge`. */
  | { ok: false; warning: string }
  /** D-170: the individual has this visit then; send again with `different` to keep both. */
  | { ok: false; booked: BookedVisit };

/** Reads the API's answer to a `VisitSend`. Anything not foreseen throws, to the app's own error handling. */
export async function readVisitAnswer(res: Response, sent: VisitSend): Promise<VisitAnswer> {
  const body: unknown = await res.json().catch(() => null);
  if (res.ok) {
    const made = body as { id?: string; firstVisitId?: string; made?: number };
    return { ok: true, id: made.firstVisitId ?? made.id ?? "", made: made.made ?? 1 };
  }
  const error = (body as { error?: { code: string; message: string; details?: unknown } } | null)?.error;
  if (res.status === 409 && error?.code === "NEEDS_OK") return { ok: false, warning: error.message };
  if (res.status === 409 && error?.code === "ALREADY_BOOKED") return { ok: false, booked: error.details as BookedVisit };
  if (error && (res.status === 400 || error.code === "SUPPORT_READ_ONLY")) return { ok: false, error: error.message };
  throw new Error(`${sent.method} ${sent.path.split("/").slice(0, 2).join("/")} failed with ${res.status}`);
}
