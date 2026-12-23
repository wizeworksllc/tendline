import Link from "next/link";
import type { UnbilledWork } from "@tendline/contracts";
import { HomeRow, HomeRows } from "@/components/home-parts";
import { getWords } from "@/lib/lang";
import { BASE, quantityText } from "@/lib/private-pay";
import { BillSessionsButton } from "./dialogs";

/**
 * VISIT-10 (D-109): finished sessions on no invoice, a row per customer, each with its one step to bill them.
 * D-132: rows of a home panel; the row opens the customer, the step sits on top of it.
 */
export async function UnbilledList({ rows, canBill }: { rows: UnbilledWork[]; canBill: boolean }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.office.privatePay.unbilled;
  return (
    <HomeRows>
      {rows.map((u) => {
        const page = `${BASE}/customers/${u.customer.id}`;
        const work = u.services.map((s) => `${w.work(s.sessions, terms.service[s.service])}, ${quantityText(Math.round((s.minutes / 60) * 100) / 100, "hour", lang)}`).join("; ");
        const notes = [u.unrated ? w.noRate(u.unrated) : null, u.customer.active ? null : w.inactive].filter(Boolean).join(" ");
        // A missing rate or an inactive customer is fixed on the customer's page before its sessions can be billed.
        const blocked = u.unrated > 0 || !u.customer.active;
        return (
          <HomeRow
            key={u.customer.id}
            href={page}
            title={u.customer.name}
            line={`${work} · ${w.span(f.dateShort(u.firstDay), f.dateShort(u.lastDay))}`}
            below={notes ? <span className="text-sm text-warning">{notes}</span> : undefined}
            end={u.amountCents > 0 ? <span className="font-semibold tabular-nums">{f.money(u.amountCents)}</span> : undefined}
            action={
              canBill &&
              (blocked ? (
                <Link href={page} className="btn btn-sm whitespace-nowrap max-sm:min-h-11">{u.unrated ? w.addRate : w.open}</Link>
              ) : (
                <BillSessionsButton work={u} />
              ))
            }
          />
        );
      })}
    </HomeRows>
  );
}
