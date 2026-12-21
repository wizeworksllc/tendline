"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@wizeworks/silicaui-react";
import type { UnbilledWork } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { BASE, quantityText } from "@/lib/private-pay";
import { BillSessionsButton } from "./dialogs";

/** How many customers show before "Show all" (list cap: the page's list is its invoices). */
const SHOWN = 3;

/** VISIT-10 (D-109): finished sessions on no invoice, a row per customer, each with its one step to bill them. */
export function UnbilledList({ rows, canBill }: { rows: UnbilledWork[]; canBill: boolean }) {
  const { lang, t, terms, f } = useWords();
  const w = t.office.privatePay.unbilled;
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, SHOWN);
  return (
    <>
      <ul className="flex flex-col">
        {shown.map((u, i) => {
          const page = `${BASE}/customers/${u.customer.id}`;
          const work = u.services.map((s) => `${w.work(s.sessions, terms.service[s.service])}, ${quantityText(Math.round((s.minutes / 60) * 100) / 100, "hour", lang)}`).join("; ");
          const notes = [u.unrated ? w.noRate(u.unrated) : null, u.customer.active ? null : w.inactive].filter(Boolean).join(" ");
          // A missing rate or an inactive customer is fixed on the customer's page before its sessions can be billed.
          const blocked = u.unrated > 0 || !u.customer.active;
          return (
            <li key={u.customer.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2.5 py-3 ${i ? "border-t border-base-200" : ""}`}>
              <span className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                <Link href={page} className="link link-hover self-start font-semibold">{u.customer.name}</Link>
                <span className="text-sm text-secondary">
                  {work} · {w.span(f.dateShort(u.firstDay), f.dateShort(u.lastDay))}
                </span>
                {notes && <span className="text-sm text-warning">{notes}</span>}
              </span>
              <span className="flex items-center gap-4 max-sm:w-full max-sm:justify-between">
                <span className="font-semibold tabular-nums">{u.amountCents ? f.money(u.amountCents) : ""}</span>
                {canBill &&
                  (blocked ? (
                    <Link href={page} className="btn btn-sm whitespace-nowrap max-sm:min-h-11">{u.unrated ? w.addRate : w.open}</Link>
                  ) : (
                    <BillSessionsButton work={u} />
                  ))}
              </span>
            </li>
          );
        })}
      </ul>
      {rows.length > SHOWN && (
        <Button size="sm" variant="link" className="self-start px-0" aria-expanded={all} onClick={() => setAll((on) => !on)}>
          {all ? t.shared.actList.less : t.shared.actList.more}
        </Button>
      )}
    </>
  );
}
