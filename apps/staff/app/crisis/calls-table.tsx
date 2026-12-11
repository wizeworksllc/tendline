import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { CrisisCall } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { clientInitials, fullName } from "@/lib/clients";
import { followUpState, received } from "@/lib/crisis";
import { getWords } from "@/lib/lang";
import { words } from "@/lib/words";
import { DoneButton } from "./done-button";

/**
 * CRISIS-02 and CRISIS-04: logged calls, newest first. Clients show as initials;
 * the full name is one click away on their record. A follow-up that is not
 * done can be marked done from its row, by someone who may write to the log.
 */
export async function CallsTable({ items, today, wide = false, canMark }: { items: CrisisCall[]; today: string; wide?: boolean; canMark: boolean }) {
  const { lang } = await getWords();
  return (
    <Card>
      <Table stack="lg">
        <thead>
          <tr>
            <th scope="col">Received</th>
            <th scope="col">Client</th>
            <th scope="col">Caller</th>
            <th scope="col">What happened</th>
            <th scope="col">Outcome</th>
            {wide && <th scope="col" className="hidden @5xl:table-cell">Taken by</th>}
            <th scope="col">Follow-up</th>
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
                    {k.minutes !== null && <span className="font-normal text-secondary">{k.minutes} min</span>}
                  </span>
                </th>
                <td data-label="Client" className="align-top">
                  <Link href={`/clients/${k.client.id}`} className="link link-hover font-semibold" title={fullName(k.client)}>
                    {clientInitials(k.client)}
                  </Link>
                </td>
                <td data-label="Caller" className="align-top">{k.caller}</td>
                <td data-label="What happened" className="align-top">
                  <span className="flex max-w-prose flex-col gap-0.5">
                    {k.concerns.length > 0 && <span className="font-semibold">{k.concerns.map((c) => words.crisisConcern[c]).join(", ")}</span>}
                    <span>{k.situation}</span>
                    {k.actions && <span className="text-secondary">{k.actions}</span>}
                  </span>
                </td>
                <td data-label="Outcome" className="align-top">
                  {k.outcome === "emergency" ? <StateLabel text={words.crisisOutcome[k.outcome]} tone="error" /> : words.crisisOutcome[k.outcome]}
                </td>
                {wide && (
                  <td data-label="Taken by" className="hidden align-top @5xl:table-cell">{k.takenBy.name}</td>
                )}
                <td data-label="Follow-up" className="basis-full align-top">
                  {follow ? (
                    <span className="inline-flex flex-col items-start gap-1.5 align-top">
                      <StateLabel {...follow} />
                      {k.followUp.note && <span className="text-secondary">{k.followUp.note}</span>}
                      {canMark && !k.followUp.doneOn && <DoneButton id={k.id} />}
                    </span>
                  ) : (
                    <span className="text-secondary">None</span>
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
