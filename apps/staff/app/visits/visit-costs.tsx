import type { ReactNode } from "react";
import { Heading } from "@wizeworks/silicaui-react";
import type { VisitDetail } from "@tendline/contracts";
import { Definitions } from "@/components/definitions";
import { getWords } from "@/lib/lang";

/**
 * EXP-01 EXP-02 EXP-03: the miles and expenses paid with a visit, with the
 * consultant's reason for typed miles and each receipt. On the visit record and
 * beside the approval decision, since approving the visit pays them.
 */
export async function VisitCosts({ visit: v, headingLevel = 2, layout }: { visit: VisitDetail; headingLevel?: 2 | 3; layout?: "stack" }) {
  const { t: words, terms, f } = await getWords();
  const t = words.visits.record;
  if (!v.trip && v.expenses.length === 0) return null;
  const trip = v.trip;
  // Miles typed where no road distance was known are the whole drive; the usual commute came off after.
  const typed = trip && trip.roadMiles === null && trip.commuteMiles > 0 ? Math.round((trip.claimedMiles + trip.commuteMiles) * 10) / 10 : null;
  return (
    <section aria-labelledby="costs" className={headingLevel === 2 ? "flex flex-col gap-3" : "flex flex-col gap-1.5"}>
      {headingLevel === 2 ? (
        <Heading level={2} size={5} id="costs" className="flex min-h-9 items-center">{t.costs}</Heading>
      ) : (
        <Heading level={3} size={6} id="costs">{t.costs}</Heading>
      )}
      <Definitions
        layout={layout}
        rows={[
          ...(trip && trip.from !== "none"
            ? ([
                [
                  t.milesClaimed,
                  <span key="m">
                    <span className="tabular-nums">{f.miles(trip.claimedMiles)}</span>
                    {trip.amountCents !== null && <span className="text-secondary tabular-nums"> · {f.money(trip.amountCents)}</span>}
                    {trip.commuteMiles > 0 && (
                      <span className="block text-secondary">{t.lessCommute(typed === null ? null : f.miles(typed), f.miles(trip.commuteMiles))}</span>
                    )}
                    {trip.editReason && (
                      <span className="block text-secondary">
                        {t.changedFrom(trip.calculatedMiles === null ? t.noDistance : f.miles(trip.calculatedMiles), trip.editReason)}
                      </span>
                    )}
                  </span>,
                ],
              ] as [string, ReactNode][])
            : []),
          ...v.expenses.map((e): [string, ReactNode] => [
            terms.expenseCategory[e.category],
            <span key={e.id}>
              <span className="tabular-nums">{f.money(e.amountCents)}</span>
              {e.receipt ? (
                <>
                  {" · "}
                  <a href={`/expenses/${e.id}/receipt`} target="_blank" rel="noopener" className="link link-primary">
                    {t.receipt}
                  </a>
                </>
              ) : (
                <span className="text-secondary"> · {t.noReceipt}</span>
              )}
              {e.note && <span className="block text-secondary">{e.note}</span>}
            </span>,
          ]),
        ]}
      />
      {trip?.from === "none" && v.expenses.length === 0 && <p className="text-sm text-secondary">{t.firstVisit(v.staff.name)}</p>}
      <p className="text-sm text-secondary">{t.paidWith}</p>
    </section>
  );
}
