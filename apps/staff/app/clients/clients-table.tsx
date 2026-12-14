import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { ClientListItem } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { authState, listName } from "@/lib/clients";
import { upcoming } from "@/lib/visits";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";

/**
 * CLIENT-01 list. A narrow screen stacks each client into a block with their next authorization; a wide one adds the rest.
 * The next visit shows from 56rem; services, which the units column already names, only on the widest screens.
 * flagMissing marks an active or on-hold client with no open authorization: their visits can't be billed.
 */
export function ClientsTable({ clients, flagMissing, today, lang }: { clients: ClientListItem[]; flagMissing: boolean; today: string; lang: Lang }) {
  const t = staffWords(lang).clients;
  const w = t.list;
  const words = terms(lang);
  const f = staffFormat(lang);
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <th scope="col">{w.client}</th>
            <th scope="col" className="hidden @3xl:table-cell">{t.field.regionalCenter}</th>
            <th scope="col" className="hidden @6xl:table-cell">{t.field.services}</th>
            <th scope="col" className="hidden @5xl:table-cell">{t.field.bcba}</th>
            <th scope="col">{w.unitsUsed}</th>
            <th scope="col">{w.authorization}</th>
            <th scope="col" className="hidden @4xl:table-cell">{w.nextVisit}</th>
          </tr>
        </thead>
        <tbody>
          {clients.map((c) => {
            const next = c.nextAuthorization;
            const state = next ? authState(next, today, lang) : null;
            return (
              <tr key={c.id} className="row-link-host">
                <th scope="row">
                  <Link href={`/clients/${c.id}`} className="link link-hover row-link">{listName(c)}</Link>
                  <div className="font-normal text-secondary">
                    {c.uci && <span className="font-mono">UCI {c.uci}</span>}
                    {c.uci && c.city && ", "}
                    {c.city}
                  </div>
                  {flagMissing && !c.planInUse && !c.crisisOnly && (
                    <div className="mt-1">
                      <StateLabel text={w.intakeLabel} tone="muted" size="sm" />
                    </div>
                  )}
                </th>
                <td className="hidden font-mono @3xl:table-cell">{c.regionalCenter.shortName ?? c.regionalCenter.name}</td>
                <td className="hidden @6xl:table-cell">{c.services.map((s) => words.service[s]).join(", ")}</td>
                <td className="hidden @5xl:table-cell">{c.bcba?.name ?? <span className="text-secondary">{t.field.notAssigned}</span>}</td>
                <td>
                  {next ? (
                    <div className="flex flex-col gap-0.5">
                      <UnitsBar used={next.unitsUsed} authorized={next.unitsAuthorized} unit={next.unit} />
                      <span className="text-secondary">{next.serviceName}</span>
                    </div>
                  ) : c.crisisOnly ? (
                    <span className="text-secondary">{w.crisisLine}</span>
                  ) : flagMissing ? (
                    <StateLabel text={w.noOpenAuth} tone="warning" />
                  ) : (
                    <span className="text-secondary">{w.noOpenAuth}</span>
                  )}
                </td>
                <td>
                  {next && state && (
                    <div className="flex flex-col items-start gap-1">
                      <StateLabel {...state} />
                      <span className="text-secondary">{w.ends(f.dateShort(next.endDate))}</span>
                    </div>
                  )}
                </td>
                <td className="hidden whitespace-nowrap @4xl:table-cell">
                  {c.nextVisit ? (
                    <Link href={`/visits/${c.nextVisit.id}`} className="link link-hover row-link-over">
                      {f.label(upcoming(c.nextVisit.start, today, lang))}
                    </Link>
                  ) : (
                    <span className="text-secondary">{w.noneBooked}</span>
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
