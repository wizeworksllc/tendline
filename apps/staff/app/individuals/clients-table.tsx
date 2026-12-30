import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { CLIENT_SORT_START, type ClientListEntry, type ClientSort } from "@tendline/contracts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { SortHead } from "@/components/list-parts";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { authState, fullName } from "@/lib/clients";
import { clientColumns } from "./filters";
import { upcoming } from "@/lib/visits";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";

/**
 * CLIENT-01 list, the same compact table as Approvals (size sm, each cell one or two short lines).
 * A narrow container stacks each client into a block with their next authorization; a wide one adds the rest.
 * The center shows from 48rem, the next visit from 56rem, the BCBA from 64rem. Names, centers, BCBAs and dates never wrap: a short
 * line keeps every row the same height, so more clients fit on the screen.
 * flagMissing marks an active or on-hold client with no open authorization: their visits can't be billed,
 * and one with no plan in use yet, still in intake (a short badge beside the name, D-62).
 * D-64: the client link covers the row; the next-visit link sits on top of it (row-link-over).
 * PLAT-12, D-131: the client's photo (or initials) beside their name, and their BCBA's beside the BCBA.
 */
export function ClientsTable({ clients, flagMissing, today, lang }: { clients: ClientListEntry[]; flagMissing: boolean; today: string; lang: Lang }) {
  const all = staffWords(lang);
  const t = all.clients;
  const w = t.list;
  const columns = clientColumns(all);
  const head = (key: ClientSort, className?: string) => <SortHead column={columns[key]} start={CLIENT_SORT_START} {...(className ? { className } : {})} />;
  const words = terms(lang);
  const f = staffFormat(lang);
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            {head("name")}
            {head("center", "hidden @3xl:table-cell")}
            {head("bcba", "hidden @5xl:table-cell")}
            {head("used")}
            {head("ending")}
            {head("visit", "hidden @4xl:table-cell")}
            <OpenHead label={all.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {clients.map((c) => {
            const { next, state, intake, where } = rowFacts(c, flagMissing, today, lang);
            return (
              <tr key={c.id} className="row-link-host">
                <th scope="row" className="max-w-72 font-normal @max-xl:max-w-none">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={fullName(c)} photoId={c.photoId} size="sm" label={false} className="flex-none" />
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-2">
                        <Link href={`/individuals/${c.id}`} className="row-link min-w-0 truncate font-semibold">{fullName(c)}</Link>
                        {intake && (
                          <span className="flex-none">
                            <StateLabel text={w.intakeLabel} tone="waiting" size="sm" />
                          </span>
                        )}
                      </div>
                      {where && <div className="truncate text-sm text-secondary">{where}</div>}
                    </div>
                  </div>
                </th>
                <td className="hidden whitespace-nowrap @3xl:table-cell">{c.regionalCenter.shortName ?? c.regionalCenter.name}</td>
                <td className="hidden whitespace-nowrap @5xl:table-cell">
                  {c.bcba ? (
                    <span className="flex items-center gap-2">
                      <PersonAvatar name={c.bcba.name} photoId={c.bcbaPhotoId} size="xs" label={false} className="flex-none" />
                      {c.bcba.name}
                    </span>
                  ) : (
                    <span className="text-secondary">{t.field.notAssigned}</span>
                  )}
                </td>
                <td>
                  {next ? (
                    <div className="flex flex-col gap-0.5">
                      <UnitsBar used={next.unitsUsed} authorized={next.unitsAuthorized} unit={next.unit} period={next.unitsPeriod} short />
                      {/* The short name ("Crisis", "FBS"): a long service name cut off in a narrow column says nothing. */}
                      <span className="whitespace-nowrap text-sm text-secondary" title={next.serviceName}>
                        {next.serviceKind ? words.service[next.serviceKind] : next.serviceName}
                      </span>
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
                    <div className="flex flex-col items-start gap-0.5">
                      <StateLabel {...state} size="sm" />
                      <span className="whitespace-nowrap text-sm text-secondary">{w.ends(f.dateShort(next.endDate))}</span>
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
                <OpenCell />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

/** What a row and a card both show: the open authorization that ends first and its state, the Intake flag, and UCI · city. */
export function rowFacts(c: ClientListEntry, flagMissing: boolean, today: string, lang: Lang) {
  const next = c.nextAuthorization;
  return {
    next,
    state: next ? authState(next, today, lang) : null,
    intake: flagMissing && !c.planInUse && !c.crisisOnly,
    // D-139: under All, a row says when the person is not active.
    where: [c.status !== "active" && terms(lang).clientStatus[c.status], c.uci && `UCI ${c.uci}`, c.city].filter(Boolean).join(" · "),
  };
}
