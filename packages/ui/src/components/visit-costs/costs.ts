// EXP-02, EXP-03 (D-164): a visit's miles and expenses while someone changes
// them, and the calls that save them. Both apps answer at the same addresses.
import type { ApiError, ExpenseCategory, MileageClaim, VisitDetail } from "@tendline/contracts";

/** An expense on the screen. `id`: it is saved already. `file`: a receipt picked and not sent yet. */
export interface CostExpense {
  key: string;
  id: string | null;
  category: ExpenseCategory;
  amountCents: number;
  note: string | null;
  /** The saved one has a receipt, and it stays. */
  receipt: boolean;
  file: File | null;
}

/** `miles`: as typed, so the whole drive when the commute comes off it after. Null: none are claimed. */
export interface Costs {
  miles: { typed: number; reason: string | null } | null;
  expenses: CostExpense[];
}

export const NO_COSTS: Costs = { miles: null, expenses: [] };
const tenths = (n: number) => Math.round(n * 10) / 10;

/** Miles typed for a trip whose road distance is unknown are the whole drive; the usual commute came off after. */
export function costsOf(v: Pick<VisitDetail, "trip" | "expenses">): Costs {
  const t = v.trip;
  return {
    miles: t && t.claimedMiles > 0 ? { typed: t.roadMiles === null ? tenths(t.claimedMiles + t.commuteMiles) : t.claimedMiles, reason: t.editReason } : null,
    expenses: v.expenses.map((e) => ({ key: e.id, id: e.id, category: e.category, amountCents: e.amountCents, note: e.note, receipt: e.receipt !== null, file: null })),
  };
}

export const visitAt = (id: string) => `/visits/${encodeURIComponent(id)}`;

export type CostChange =
  | { kind: "miles"; miles: Costs["miles"] }
  | { kind: "delete"; id: string }
  | { kind: "expense"; expense: CostExpense };

const sameExpense = (a: CostExpense, b: CostExpense) => !a.file && a.category === b.category && a.amountCents === b.amountCents && a.note === b.note && a.receipt === b.receipt;

/** What has to be sent to get from `was` to `now`, one call each. */
export function costChanges(was: Costs, now: Costs): CostChange[] {
  const left = new Map(was.expenses.map((e) => [e.key, e]));
  const kept = new Set(now.expenses.map((e) => e.key));
  return [
    ...(was.miles?.typed !== now.miles?.typed || (was.miles?.reason ?? null) !== (now.miles?.reason ?? null) ? [{ kind: "miles" as const, miles: now.miles }] : []),
    ...was.expenses.flatMap((e) => (e.id && !kept.has(e.key) ? [{ kind: "delete" as const, id: e.id }] : [])),
    ...now.expenses.flatMap((e) => {
      const before = left.get(e.key);
      return before && sameExpense(e, before) ? [] : [{ kind: "expense" as const, expense: e }];
    }),
  ];
}

/** `was` once one of its changes is saved, so a second try never sends it again. */
export function afterChange(was: Costs, x: CostChange): Costs {
  if (x.kind === "miles") return { ...was, miles: x.miles };
  if (x.kind === "delete") return { ...was, expenses: was.expenses.filter((e) => e.id !== x.id) };
  const saved = { ...x.expense, receipt: x.expense.receipt || x.expense.file !== null, file: null };
  return { ...was, expenses: was.expenses.some((e) => e.key === saved.key) ? was.expenses.map((e) => (e.key === saved.key ? saved : e)) : [...was.expenses, saved] };
}

/** Null when it is saved, else what to say. `at`: the address of the visit or session. `failed`: what to say when there is no answer to read. */
export function sendCost(at: string, x: CostChange, failed: string, onProgress?: (percent: number) => void): Promise<string | null> {
  const [method, url] = // slop-ok: HTTP methods
    x.kind === "miles" ? ["PUT", `${at}/mileage`] : x.kind === "delete" ? ["DELETE", `${at}/expenses/${x.id}`] : x.expense.id ? ["PUT", `${at}/expenses/${x.expense.id}`] : ["POST", `${at}/expenses`];
  let body: FormData | string | null = null;
  if (x.kind === "miles") body = JSON.stringify({ claimedMiles: x.miles?.typed ?? 0, ...(x.miles?.reason ? { reason: x.miles.reason } : {}) } satisfies MileageClaim);
  if (x.kind === "expense") {
    const e = x.expense;
    body = new FormData();
    body.set("category", e.category);
    body.set("amount", (e.amountCents / 100).toFixed(2));
    if (e.note) body.set("note", e.note);
    if (e.file) body.set("receipt", e.file);
    else if (!e.receipt) body.set("receiptGone", "1");
  }
  // XMLHttpRequest, because fetch can't say how much of a receipt has gone up.
  return new Promise((done) => {
    const req = new XMLHttpRequest();
    req.open(method!, url!);
    if (typeof body === "string") req.setRequestHeader("content-type", "application/json");
    if (onProgress) req.upload.onprogress = (p) => p.lengthComputable && onProgress(Math.round((p.loaded / p.total) * 100));
    req.onload = () => {
      if (req.status >= 200 && req.status < 300) return done(null);
      try {
        done((JSON.parse(req.responseText) as ApiError).error.message);
      } catch {
        done(failed);
      }
    };
    req.onerror = () => done(failed);
    req.send(body);
  });
}
