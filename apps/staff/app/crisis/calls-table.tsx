import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { CrisisCall } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { clientInitials, fullName, listName } from "@/lib/clients";
import { followUpBadge, received } from "@/lib/crisis";
import { getWords } from "@/lib/lang";
import { DoneButton } from "./done-button";

/** CLIENT-01: the name the reader may see, as the API marked it. */
const shownName = (c: CrisisCall["client"]) => (c.named ? listName(c) : clientInitials(c));

/** The call in full sits on the client's Crisis calls tab, beside their other calls. */
export const callHref = (k: CrisisCall) => `/clients/${k.client.id}/crisis-calls?call=${k.id}#call`;

/**
 * CRISIS-02 and CRISIS-04: logged calls, newest first, one compact table on the
 * Crisis line page and on Crisis calls (the layout standard's `size="sm"`, as on
 * Approvals). A row opens the call in full (D-64); the client's name and a
 * "Mark done" button sit on top of that link and work on their own. What
 * happened is cut to two lines here: the call shows it all. The client is named
 * in full for the people who may read it, else by initials (CLIENT-01). A
 * follow-up is a one-word badge with the person under it (D-62). Under 56rem
 * of table the client and caller join the first cell, so what happened keeps
 * a readable width on a tablet.
 */
export async function CallsTable({ items, today, wide = false, canMark }: { items: CrisisCall[]; today: string; wide?: boolean; canMark: boolean }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.office.crisis.calls;
  return (
    <Card>
      <Table size="sm" stack="lg">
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
            const follow = followUpBadge(k.followUp, lang);
            const name = shownName(k.client);
            const client = (
              <Link href={`/clients/${k.client.id}`} className="link link-hover row-link-over font-semibold" title={k.client.named ? undefined : fullName(k.client)}>
                {name}
              </Link>
            );
            return (
              <tr key={k.id} className="row-link-host">
                <th scope="row" className="align-top">
                  <span className="flex flex-col">
                    <Link href={callHref(k)} className="row-link whitespace-nowrap outline-none focus-visible:underline" aria-label={w.openCall(name, received(k.receivedAt, today, lang))}>
                      {received(k.receivedAt, today, lang)}
                    </Link>
                    {/* Under 56rem of table the client and caller have no columns: the client takes its own line, and the caller one with the length, wide enough for "Group home" or "Grandmother". */}
                    <span className="font-normal @4xl:hidden">{client}</span>
                    <span className="block max-w-48 truncate text-sm font-normal text-secondary @4xl:hidden" title={k.caller}>
                      {k.minutes !== null ? `${k.caller} · ${f.duration(k.minutes)}` : k.caller}
                    </span>
                    {k.minutes !== null && <span className="hidden text-sm font-normal text-secondary @4xl:inline">{f.duration(k.minutes)}</span>}
                  </span>
                </th>
                <td data-label={w.client} className="hidden align-top whitespace-nowrap @4xl:table-cell">{client}</td>
                <td data-label={w.caller} className="hidden align-top @4xl:table-cell">
                  {/* A short caller type keeps its width; a long one stops at 11rem. */}
                  <span className="block max-w-44 truncate whitespace-nowrap" title={k.caller}>{k.caller}</span>
                </td>
                <td data-label={w.whatHappened} className="align-top">
                  <span className="flex max-w-prose flex-col">
                    {k.concerns.length > 0 && <span className="line-clamp-1 font-semibold">{k.concerns.map((c) => terms.crisisConcern[c]).join(", ")}</span>}
                    <span className="line-clamp-2">{k.situation}</span>
                  </span>
                </td>
                <td data-label={w.outcome} className="align-top whitespace-nowrap">
                  {k.outcome === "emergency" ? <StateLabel text={terms.crisisOutcome[k.outcome]} tone="error" /> : terms.crisisOutcome[k.outcome]}
                </td>
                {wide && (
                  <td data-label={w.takenBy} className="hidden align-top whitespace-nowrap @5xl:table-cell">{k.takenBy.name}</td>
                )}
                <td data-label={w.followUp} className="basis-full align-top">
                  {follow ? (
                    <span className="inline-flex flex-col items-start gap-1 align-top">
                      <StateLabel text={follow.text} tone={follow.tone} />
                      {follow.who && <span className="text-sm whitespace-nowrap text-secondary">{follow.who}</span>}
                      {canMark && !k.followUp.doneOn && (
                        <span className="row-link-over">
                          <DoneButton id={k.id} />
                        </span>
                      )}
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
