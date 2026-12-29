"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, Card, CardBody, FieldStatus, List, ListRow, Progress } from "@wizeworks/silicaui-react";
import type { VisitDetail, VisitTrip } from "@tendline/contracts";
import { fieldFormat, milesSource, milesText, overlayWords, terms, visitCostWords, type Lang } from "@tendline/i18n";
import { AlertTriangle, Pencil, Plus, Trash2 } from "../../icons";
import { FormModal, FormModalBody, FormModalFoot, useFormModal } from "../form-modal/form-modal";
import { afterChange, costChanges, costsOf, NO_COSTS, sendCost, visitAt, type CostChange, type CostExpense, type Costs } from "./costs";
import { enterHere, ExpenseFields, MilesFields, type CostFields } from "./fields";

/** The line that is open: the miles, an expense by its key, or a new expense. */
type Line = { kind: "miles" } | { kind: "expense"; key: string | null };

interface Shown {
  lang: Lang;
  costs: Costs;
  trip: VisitTrip | null;
  /** The individual or facility the drive came from, as this app names it. */
  from: string | null;
  /** The miles after the usual commute, once saved; else as typed. */
  claimed: number | null;
  /** The consultant's changed miles wait for the office. */
  flagged?: boolean;
  /** The agency pays for miles, so they can be added (D-175). */
  milesPaid: boolean;
}

const spent = (e: CostExpense, lang: Lang) => `${terms(lang).expenseCategory[e.category]} · ${fieldFormat(lang).money(e.amountCents)}`;

/** The lines, each with its pencil and bin, and the buttons for a new one. `open`: a line opened in place. */
function Lines({ lang, costs, trip, from, claimed, flagged = false, milesPaid, milesOnly = false, on, bare = false, line, open }: Shown & { /** A facility session has no expenses. */ milesOnly?: boolean; on: { open: (line: Line) => void; remove: (line: Line) => void } | null; /** The buttons for a new line are somewhere else: `CostAdd`. */ bare?: boolean; line?: Line | null; open?: ReactNode }) {
  const w = visitCostWords(lang);
  const f = fieldFormat(lang);
  const miles = claimed ? milesText(claimed, lang) : null;
  const pays = trip && trip.amountCents && claimed === trip.claimedMiles ? ` · ${f.money(trip.amountCents)}` : "";
  const tools = (what: string, at: Line) =>
    on && (
      <span className="-mr-2 flex shrink-0 self-center">
        <Button type="button" variant="ghost" shape="square" aria-label={w.changeOne(what)} title={w.changeOne(what)} onClick={() => on.open(at)}>
          <Pencil aria-hidden />
        </Button>
        <Button type="button" variant="ghost" shape="square" aria-label={w.deleteOne(what)} title={w.deleteOne(what)} onClick={() => on.remove(at)}>
          <Trash2 aria-hidden />
        </Button>
      </span>
    );
  const newMiles = line?.kind === "miles" && !costs.miles;
  const any = miles !== null || costs.expenses.length > 0;
  const hint = milesPaid && !costs.miles && trip ? (trip.from === "none" ? w.firstVisit : trip.from !== "typed" && trip.calculatedMiles === null ? w.noRoad : null) : null;
  return (
    <div className="flex flex-col gap-3">
      {(any || open) && (
        <List className="rounded-none border-t border-base-300">
          {line?.kind === "miles" && !newMiles ? (
            <li className="list-none py-3">{open}</li>
          ) : (
            miles && (
              <ListRow className="items-start gap-3 px-0 py-2">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="tabular-nums">{miles}{pays}</span>
                  <span className="text-sm break-words text-secondary">{milesSource(trip, claimed!, costs.miles?.reason ?? null, from, lang)}</span>
                  {flagged && (
                    <span className="flex items-start gap-1.5 text-sm">
                      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                      {w.officeChecks}
                    </span>
                  )}
                </span>
                {tools(miles, { kind: "miles" })}
              </ListRow>
            )
          )}
          {costs.expenses.map((e) =>
            line?.kind === "expense" && line.key === e.key ? (
              <li key={e.key} className="list-none py-3">{open}</li>
            ) : (
              <ListRow key={e.key} className="items-start gap-3 px-0 py-2">
                <span className="flex min-w-0 flex-1 flex-col items-start">
                  <span className="tabular-nums">{spent(e, lang)}</span>
                  {e.note && <span className="text-sm break-words text-secondary">{e.note}</span>}
                  {e.receipt && e.id ? (
                    <a href={`/expenses/${e.id}/receipt`} target="_blank" rel="noopener" className="link inline-flex min-h-6 items-center text-sm link-primary">{w.receipt}</a>
                  ) : (
                    <span className="max-w-full truncate text-sm text-secondary">{e.file ? e.file.name : w.noReceipt}</span>
                  )}
                </span>
                {tools(spent(e, lang), { kind: "expense", key: e.key })}
              </ListRow>
            ),
          )}
          {(newMiles || (line?.kind === "expense" && line.key === null)) && <li className="list-none py-3">{open}</li>}
        </List>
      )}
      {hint ? <p className="text-sm text-secondary">{hint}</p> : !any && !open && on && <p className="text-sm text-secondary">{w.none}</p>}
      {on && !bare && (
        <div className="flex flex-wrap gap-2">
          {milesPaid && !costs.miles && !newMiles && (
            <Button type="button" onClick={() => on.open({ kind: "miles" })}>
              <Plus aria-hidden />
              {w.addMiles}
            </Button>
          )}
          {!milesOnly && (
            <Button type="button" onClick={() => on.open({ kind: "expense", key: null })}>
              <Plus aria-hidden />
              {w.addExpense}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export interface CostDraft {
  costs: Costs;
  /** Something here is not saved. */
  typed: () => boolean;
  /** Takes in the line that is still open. False: it needs putting right, and says so. */
  settle: () => boolean;
  /** Sends every change, one after the other. Null when all are saved, else what to say; a second try sends only what is left. */
  save: (visitId: string) => Promise<string | null>;
  /** For CostsDraft. */
  parts: { line: Line | null; go: (line: Line | null) => void; commit: () => boolean; drop: (line: Line) => void; miles: React.RefObject<CostFields<Costs["miles"]> | null>; expense: React.RefObject<CostFields<CostExpense> | null> };
}

/** D-164: the miles and expenses of a form that saves them together with the rest of the log. `visit`: null for a log not made yet. */
export function useCostDraft(visit: Pick<VisitDetail, "trip" | "expenses"> | null, lang: Lang): CostDraft {
  const [first] = useState<Costs>(() => (visit ? costsOf(visit) : NO_COSTS));
  const saved = useRef(first);
  const [costs, setCosts] = useState(first);
  // What `save` sends, also in the same moment an open line was taken in.
  const now = useRef(first);
  const [line, setLine] = useState<Line | null>(null);
  const miles = useRef<CostFields<Costs["miles"]>>(null);
  const expense = useRef<CostFields<CostExpense>>(null);
  const put = (next: Costs) => {
    now.current = next;
    setCosts(next);
  };
  function commit(): boolean {
    if (line?.kind === "miles") {
      const read = miles.current?.read();
      if (!read) return false;
      put({ ...now.current, miles: read });
    }
    if (line?.kind === "expense") {
      const read = expense.current?.read();
      if (!read) return false;
      const all = now.current.expenses;
      put({ ...now.current, expenses: all.some((e) => e.key === read.key) ? all.map((e) => (e.key === read.key ? read : e)) : [...all, read] });
    }
    setLine(null);
    return true;
  }
  const lineTyped = () => (line?.kind === "miles" ? miles.current : line ? expense.current : null)?.typed() ?? false;
  function settle(): boolean {
    if (line && lineTyped()) return commit();
    setLine(null);
    return true;
  }
  return {
    costs,
    typed: () => lineTyped() || costChanges(saved.current, now.current).length > 0,
    settle,
    save: async (visitId) => {
      for (const x of costChanges(saved.current, now.current)) {
        const error = await sendCost(visitAt(visitId), x, visitCostWords(lang).notSaved);
        if (error) return error;
        saved.current = afterChange(saved.current, x);
      }
      return null;
    },
    parts: {
      line,
      // Another line opens only once the open one is right, so nothing typed is lost.
      go: (next) => {
        if (next === null || settle()) setLine(next);
      },
      commit,
      drop: (at) => {
        put(at.kind === "miles" ? { ...now.current, miles: null } : { ...now.current, expenses: now.current.expenses.filter((e) => e.key !== at.key) });
        if (line && line.kind === at.kind && (line.kind === "miles" || line.key === (at as { key: string }).key)) setLine(null);
      },
      miles,
      expense,
    },
  };
}

/** The lines of a form's draft: a new or changed one opens in place, so nobody leaves the form. */
export function CostsDraft({ draft, lang, trip, from, milesPaid }: { draft: CostDraft; lang: Lang; trip: VisitTrip | null; from: string | null; milesPaid: boolean }) {
  const w = visitCostWords(lang);
  const id = useId();
  const { line, go, commit, drop, miles, expense } = draft.parts;
  const { costs } = draft;
  const at = line?.kind === "expense" && line.key !== null ? (costs.expenses.find((e) => e.key === line.key) ?? null) : null;
  const isNew = line?.kind === "miles" ? !costs.miles : !at;
  const well = line && (
    <Card role="group" aria-label={line.kind === "miles" ? (isNew ? w.addMiles : w.changeMiles) : isNew ? w.addExpense : w.changeExpense} onKeyDown={enterHere(commit)} className="bg-base-200 shadow-none">
      <CardBody className="gap-4 p-4">
      {line.kind === "miles" ? <MilesFields ref={miles} id={id} lang={lang} trip={trip} miles={costs.miles} /> : <ExpenseFields key={line.key ?? "new"} ref={expense} id={id} lang={lang} expense={at} />}
      <div className="flex justify-end gap-2">
        <Button type="button" onClick={() => go(null)}>{w.cancel}</Button>
        <Button type="button" onClick={commit}>{isNew ? w.add : w.done}</Button>
      </div>
      </CardBody>
    </Card>
  );
  // The miles as saved have the commute off; changed ones show as typed.
  const typed = costs.miles?.typed ?? null;
  const claimed = typed !== null && trip && trip.claimedMiles > 0 && typed === costsOf({ trip, expenses: [] }).miles?.typed ? trip.claimedMiles : typed;
  return <Lines lang={lang} costs={costs} trip={trip} from={from} claimed={claimed} milesPaid={milesPaid} on={{ open: go, remove: drop }} bare line={line} open={well} />;
}

/** The links that open a new line of a `CostsDraft`, for the heading over it. */
export function CostAdd({ draft, lang, milesPaid }: { draft: CostDraft; lang: Lang; milesPaid: boolean }) {
  const w = visitCostWords(lang);
  const { line, go } = draft.parts;
  const add = (label: string, at: Line) => (
    <button type="button" className="link link-primary inline-flex min-h-6 items-center gap-1 text-sm font-semibold max-sm:min-h-11" onClick={() => draft.settle() && go(at)}>
      <Plus aria-hidden className="size-4" />
      {label}
    </button>
  );
  return (
    <span className="flex flex-wrap gap-x-4">
      {milesPaid && !draft.costs.miles && line?.kind !== "miles" && add(w.addMiles, { kind: "miles" })}
      {add(w.addExpense, { kind: "expense", key: null })}
    </span>
  );
}

/**
 * D-164: the miles and expenses of an open log, saved one at a time: the pencil opens a small box, the bin asks first.
 * `can`: this person may change this visit's, and `own`: it is their visit. What closes them is said, never only a missing button.
 */
export function VisitCosts({ visit: v, ...rest }: Pick<CostLinesProps, "lang" | "can" | "own" | "from" | "onChanged"> & { visit: Pick<VisitDetail, "id" | "trip" | "expenses" | "costsLock" | "status" | "flags" | "milesPaid"> }) {
  const w = visitCostWords(rest.lang);
  return <CostLines {...rest} at={visitAt(v.id)} costsOn={v} locked={w.paid} note={rest.own && v.status === "approved" ? w.goesBack : null} checked={rest.own && v.status !== "billed"} />;
}

/** EXP-02, D-175: the miles to a facility session, which the person who drove changes as on a visit. A session has no expenses. */
export function SessionMiles({ id, session, lang, from, onChanged }: { id: string; session: Pick<VisitDetail, "trip" | "costsLock" | "flags" | "milesPaid">; lang: Lang; from: string | null; onChanged: () => void }) {
  return (
    <CostLines at={`/sessions/${encodeURIComponent(id)}`} costsOn={{ ...session, expenses: [] }} milesOnly locked={visitCostWords(lang).paidSession} note={null} checked lang={lang} can own from={from} onChanged={onChanged} />
  );
}

interface CostLinesProps {
  /** The address the changes go to. */
  at: string;
  costsOn: Pick<VisitDetail, "trip" | "expenses" | "costsLock" | "flags" | "milesPaid">;
  milesOnly?: boolean;
  /** What to say once they are paid, and what else a change does. */
  locked: string;
  note: string | null;
  /** The office looks at miles changed by a lot. */
  checked: boolean;
  lang: Lang;
  can: boolean;
  own: boolean;
  from: string | null;
  onChanged: () => void;
}

function CostLines({ at: address, costsOn: v, milesOnly = false, locked, note, checked, lang, can, from, onChanged }: CostLinesProps) {
  const w = visitCostWords(lang);
  const [box, setBox] = useState<{ line: Line; asks: boolean } | null>(null);
  const costs = costsOf(v);
  const open = can && v.costsLock === null;
  const said = can && !open ? locked : open ? note : null;
  const at = box?.line.kind === "expense" ? (costs.expenses.find((e) => e.key === (box.line as { key: string | null }).key) ?? null) : null;
  const words = overlayWords(lang);
  const close = () => setBox(null);
  const what = box?.line.kind === "miles" ? milesText(v.trip?.claimedMiles ?? 0, lang) : at ? spent(at, lang).replace(" · ", ", ") : "";
  const save = async (x: CostChange, onProgress?: (n: number) => void) => {
    const error = await sendCost(address, x, w.notSaved, onProgress);
    if (!error) onChanged();
    return error;
  };
  return (
    <>
      <Lines
        lang={lang}
        costs={costs}
        trip={v.trip}
        from={from}
        claimed={v.trip?.claimedMiles ?? null}
        milesPaid={v.milesPaid}
        milesOnly={milesOnly}
        flagged={checked && v.flags.some((x) => x.code === "MILEAGE_EDITED")}
        on={open ? { open: (line) => setBox({ line, asks: false }), remove: (line) => setBox({ line, asks: true }) } : null}
      />
      {!open && costs.miles === null && !costs.expenses.length && <p className="text-secondary">{w.nothing}</p>}
      {said && <p className="text-sm text-secondary">{said}</p>}
      {box?.asks && (
        <FormModal title={box.line.kind === "miles" ? w.askMiles : w.askExpense} size="short" words={words} onClose={close}>
          <DeleteBox lang={lang} text={at?.receipt ? w.withReceipt(what) : w.only(what)} send={() => save(box.line.kind === "miles" ? { kind: "miles", miles: null } : { kind: "delete", id: at!.id! })} />
        </FormModal>
      )}
      {box && !box.asks && (
        <FormModal title={box.line.kind === "miles" ? (costs.miles ? w.changeMiles : w.addMiles) : at ? w.changeExpense : w.addExpense} size="short" words={words} onClose={close}>
          <LineBox lang={lang} line={box.line} costs={costs} trip={v.trip} at={at} save={save} />
        </FormModal>
      )}
    </>
  );
}

function DeleteBox({ lang, text, send }: { lang: Lang; text: string; send: () => Promise<string | null> }) {
  const w = visitCostWords(lang);
  const { leave, close } = useFormModal();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    const said = await send();
    setBusy(false);
    if (said) setError(said);
    else close();
  }
  return (
    <>
      <FormModalBody>
        <p>{text}</p>
        {error && <FieldStatus status="error" attached={false} role="alert">{error}</FieldStatus>}
      </FormModalBody>
      <FormModalFoot>
        <Button type="button" onClick={leave}>{w.cancel}</Button>
        <Button type="button" color="error" loading={busy} onClick={() => void go()}>{w.delete}</Button>
      </FormModalFoot>
    </>
  );
}

function LineBox({ lang, line, costs, trip, at, save }: { lang: Lang; line: Line; costs: Costs; trip: VisitTrip | null; at: CostExpense | null; save: (x: CostChange, onProgress?: (n: number) => void) => Promise<string | null> }) {
  const w = visitCostWords(lang);
  const id = useId();
  const miles = useRef<CostFields<Costs["miles"]>>(null);
  const expense = useRef<CostFields<CostExpense>>(null);
  const { leave, close } = useFormModal(() => (line.kind === "miles" ? miles.current : expense.current)?.typed() ?? false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    let x: CostChange;
    if (line.kind === "miles") {
      const read = miles.current?.read();
      if (!read) return;
      x = { kind: "miles", miles: read };
    } else {
      const read = expense.current?.read();
      if (!read) return;
      x = { kind: "expense", expense: read };
    }
    setError(null);
    setBusy(true);
    const said = await save(x, x.kind === "expense" && x.expense.file ? setProgress : undefined);
    setBusy(false);
    setProgress(null);
    if (said) setError(said);
    else close();
  }
  return (
    <form noValidate onSubmit={(e) => void send(e)} className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
        {line.kind === "miles" ? <MilesFields ref={miles} id={id} lang={lang} trip={trip} miles={costs.miles} /> : <ExpenseFields ref={expense} id={id} lang={lang} expense={at} disabled={busy} />}
        {progress !== null && <Progress color="primary" value={progress} showValue label={w.sending} />}
        {error && <FieldStatus status="error" attached={false} role="alert">{error}</FieldStatus>}
      </FormModalBody>
      <FormModalFoot>
        <Button type="button" onClick={leave}>{w.cancel}</Button>
        <Button type="submit" color="primary" loading={busy}>{w.save}</Button>
      </FormModalFoot>
    </form>
  );
}
