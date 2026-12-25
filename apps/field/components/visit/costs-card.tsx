"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, CardBody, FieldStatus, List, ListRow } from "@wizeworks/silicaui-react";
import type { VisitDetail, VisitExpense } from "@tendline/contracts";
import { SidePanelSection } from "@tendline/ui/side-panel";
import { guardAppUpdated } from "@tendline/ui/app-updated";
import { AlertTriangle, Trash2 } from "@tendline/ui/icons";
import { removeExpense } from "@/app/visits/[id]/actions";
import { CardHead } from "@/components/card-head";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";
import { tripRoute } from "@/lib/trip";
import { ExpenseSheet } from "./expense-sheet";
import { MilesSheet } from "./miles-sheet";

/** The card shows at most this many expenses; one button shows the rest here, where they can be taken off. */
const SHOWN = 3;

/**
 * EXP-01 to EXP-03: the miles claimed for the trip to this visit and the money
 * spent on it, at check-out and after it until the note is signed (`open`).
 * Change and Add open a sheet over the screen, so nothing typed under it is lost.
 * `panel`: on the service log it is one line until Change is pressed (D-148).
 */
export function CostsCard({ visit: v, flagPercent, open, panel = false }: { visit: VisitDetail; flagPercent: number; open: boolean; panel?: boolean }) {
  const { t, f } = useWords();
  const w = t.visit.costs;
  const m = t.checkout.trip;
  // The number goes up each time a sheet opens, so its fields start fresh.
  const [sheet, setSheet] = useState<{ kind: "miles" | "expense"; n: number; open: boolean }>({ kind: "miles", n: 0, open: false });
  const show = (kind: "miles" | "expense") => setSheet((s) => ({ kind, n: s.n + 1, open: true }));
  const hide = () => setSheet((s) => ({ ...s, open: false }));
  const [all, setAll] = useState(false);
  const [whole, setWhole] = useState(false);

  const trip = v.trip;
  const route = trip && (trip.from === "none" ? m.firstVisit : tripRoute(trip, clientName(v.client), m));
  const noRoad = trip && trip.from !== "none" && trip.roadMiles === null && trip.claimedMiles === 0;
  const spent = v.expenses.reduce((sum, e) => sum + e.amountCents, 0);
  const flagged = v.flags.some((x) => x.code === "MILEAGE_EDITED");
  const rows = (
    <>
        <List>
          {trip && (
            <ListRow className="items-center gap-4 px-0 py-2.5">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{trip.claimedMiles > 0 ? f.miles(trip.claimedMiles) : w.noMiles}</span>
                <span className="text-sm text-secondary">{noRoad ? m.noRoad : route && trip.amountCents ? w.pays(route, f.money(trip.amountCents)) : route}</span>
                {trip.editReason && <span className="text-sm break-words text-secondary">{m.yourReason(trip.editReason)}</span>}
                {flagged && (
                  <span className="flex items-start gap-1.5 text-sm">
                    <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                    {m.supervisorChecks}
                  </span>
                )}
              </span>
              {open && !panel && <Button aria-label={m.title} onClick={() => show("miles")}>{m.change}</Button>}
            </ListRow>
          )}
          <ListRow className="items-center gap-4 px-0 py-2.5">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">{spent ? f.money(spent) : w.noExpenses}</span>
              {(spent > 0 || open) && <span className="text-sm text-secondary">{spent ? w.expenses(v.expenses.length) : w.kinds}</span>}
            </span>
            {open && <Button aria-label={t.checkout.expenses.add} onClick={() => show("expense")}>{w.add}</Button>}
          </ListRow>
          {(all ? v.expenses : v.expenses.slice(0, SHOWN)).map((e) => (
            <ExpenseRow key={e.id} visitId={v.id} expense={e} open={open} />
          ))}
        </List>
        {!all && v.expenses.length > SHOWN && (
          <Button className="self-start" onClick={() => setAll(true)}>
            {t.checkout.expenses.showAll}
          </Button>
        )}
    </>
  );
  const sheets = (
    <>
      {trip && <MilesSheet key={`miles-${sheet.kind === "miles" ? sheet.n : 0}`} visitId={v.id} trip={trip} flagPercent={flagPercent} open={sheet.open && sheet.kind === "miles"} onClose={hide} />}
      <ExpenseSheet key={`expense-${sheet.kind === "expense" ? sheet.n : 0}`} visitId={v.id} open={sheet.open && sheet.kind === "expense"} onClose={hide} />
    </>
  );
  if (panel) {
    // What needs a look, or an expense with its receipt, is never folded away.
    const folded = !whole && !flagged && !trip?.editReason && !v.expenses.length;
    const none = w.noExpenses.charAt(0).toLowerCase() + w.noExpenses.slice(1);
    return (
      <SidePanelSection title={w.title} action={folded && open && <Button size="sm" className="max-sm:min-h-11" aria-label={`${m.change}: ${w.title}`} onClick={() => setWhole(true)}>{m.change}</Button>}>
        {folded ? <p>{`${trip && trip.claimedMiles > 0 ? f.miles(trip.claimedMiles) : w.noMiles}, ${none}`}</p> : <div className="-my-2.5">{rows}</div>}
        {sheets}
      </SidePanelSection>
    );
  }
  return (
    <Card>
      <CardBody className="gap-1">
        <CardHead title={w.title} />
        {rows}
      </CardBody>
      {sheets}
    </Card>
  );
}

/** One expense: what it was for, its receipt to open, and the way to take it off. */
function ExpenseRow({ visitId, expense: e, open }: { visitId: string; expense: VisitExpense; open: boolean }) {
  const router = useRouter();
  const { t, terms, f } = useWords();
  const w = t.checkout.expenses;
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const what = terms.expenseCategory[e.category];

  async function remove() {
    setRemoving(true);
    const result = await removeExpense(visitId, e.id).catch((x: unknown) => {
      guardAppUpdated(x);
      return { visit: null, error: w.notRemoved };
    });
    setRemoving(false);
    setError(result.error);
    if (result.error === null) router.refresh();
  }

  return (
    <ListRow className="items-center gap-3 px-0 py-2.5">
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="font-medium tabular-nums">{what}, {f.money(e.amountCents)}</span>
        {e.note && <span className="text-sm break-words text-secondary">{e.note}</span>}
        {e.receipt ? (
          <a href={`/expenses/${e.id}/receipt`} target="_blank" rel="noopener" className="link inline-flex min-h-7 items-center text-sm link-primary">
            {w.receipt}
          </a>
        ) : (
          <span className="text-sm text-secondary">{w.noReceipt}</span>
        )}
        {error && <FieldStatus status="error" attached={false} role="alert">{error}</FieldStatus>}
      </span>
      {open && (
        <Button variant="ghost" shape="square" loading={removing} aria-label={w.removeOne(`${what}, ${f.money(e.amountCents)}`)} title={w.remove} onClick={() => void remove()}>
          <Trash2 aria-hidden />
        </Button>
      )}
    </ListRow>
  );
}
