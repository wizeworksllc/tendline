import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { CrisisCall } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { clientInitials, fullName } from "@/lib/clients";
import { followUpState, received } from "@/lib/crisis";
import { getWords } from "@/lib/lang";
import { DoneButton } from "./done-button";

/**
 * CRISIS-02 and CRISIS-04: logged calls, newest first. Clients show as initials;
 * the full name is one click away on their record. A follow-up that is not
 * done can be marked done from its row, by someone who may write to the log.
 * Under 56rem of table the client and caller join the first cell, so what
 * happened keeps a readable width on a tablet.
 */
export async function CallsTable({ items, today, wide = false, canMark }: { items: CrisisCall[]; today: string; wide?: boolean; canMark: boolean }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.office.crisis.calls;
  return (
    <Card>
      <Table stack="lg">
        <thead>
          <tr>
            <th scope="col">{w.received}</th>
            <th scope="col" className="hidden @4xl:table-cell">{w.client}</th>
            <th scope="col" className="hidden @4xl:table-cell">{w.caller}</th>
            <th scope="col">{w.whatHappened}</th>
            <th scope="col">{w.outcome}</th>
            {wide && <th scope="col" className="hidden @5xl:table-cell">{w.takenBy}</th>}
            <th scope="col">{w.followUp}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((k) => {
            const follow = followUpState(k.followUp, lang);
            return (
              <tr key={k.id}>
                <th scope="row" className="align-top">
                  <span className="flex flex-col">
                    <span className="whitespace-nowrap">{received(k.receivedAt, today, lang)}</span>
                    {k.minutes !== null && <span className="font-normal text-secondary">{f.duration(k.minutes)}</span>}
                    <span className="font-normal @4xl:hidden">
                      <Link href={`/clients/${k.client.id}`} className="link link-hover font-semibold" title={fullName(k.client)}>
                        {clientInitials(k.client)}
                      </Link>
                      <span className="text-secondary"> · {k.caller}</span>
                    </span>
                  </span>
                </th>
                <td data-label={w.client} className="hidden align-top @4xl:table-cell">
                  <Link href={`/clients/${k.client.id}`} className="link link-hover font-semibold" title={fullName(k.client)}>
                    {clientInitials(k.client)}
                  </Link>
                </td>
                <td data-label={w.caller} className="hidden align-top @4xl:table-cell">{k.caller}</td>
                <td data-label={w.whatHappened} className="align-top">
                  <span className="flex max-w-prose flex-col gap-0.5">
                    {k.concerns.length > 0 && <span className="font-semibold">{k.concerns.map((c) => terms.crisisConcern[c]).join(", ")}</span>}
                    <span>{k.situation}</span>
                    {k.actions && <span className="text-secondary">{k.actions}</span>}
                  </span>
                </td>
                <td data-label={w.outcome} className="align-top">
                  {k.outcome === "emergency" ? <StateLabel text={terms.crisisOutcome[k.outcome]} tone="error" /> : terms.crisisOutcome[k.outcome]}
                </td>
                {wide && (
                  <td data-label={w.takenBy} className="hidden align-top @5xl:table-cell">{k.takenBy.name}</td>
                )}
                <td data-label={w.followUp} className="basis-full align-top">
                  {follow ? (
                    <span className="inline-flex flex-col items-start gap-1.5 align-top">
                      <StateLabel {...follow} />
                      {k.followUp.note && <span className="text-secondary">{k.followUp.note}</span>}
                      {canMark && !k.followUp.doneOn && <DoneButton id={k.id} />}
                    </span>
                  ) : (
                    <span className="text-secondary">{w.noFollowUp}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
