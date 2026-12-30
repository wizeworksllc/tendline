import Link from "next/link";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import type { ClientListEntry } from "@tendline/contracts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { fullName } from "@/lib/clients";
import { upcoming } from "@/lib/visits";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import { rowFacts } from "./clients-table";

/**
 * CLIENT-01, D-131: the same rows as the table, one card each (the Cards view). A card holds what a row
 * holds: the photo or initials, the name and Intake flag, UCI and city, the BCBA and the next visit, then the
 * open authorization that ends first with its units. D-64: the name's link covers the card; the next-visit
 * link sits on top of it. Three across with room, two on a tablet, one on a phone.
 */
export function ClientCards({ clients, flagMissing, today, lang }: { clients: ClientListEntry[]; flagMissing: boolean; today: string; lang: Lang }) {
  const t = staffWords(lang).clients;
  const w = t.list;
  const words = terms(lang);
  const f = staffFormat(lang);
  return (
    <div className="@container">
      <ul className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {clients.map((c) => {
          const { next, state, intake, where } = rowFacts(c, flagMissing, today, lang);
          return (
            <li key={c.id} className="flex">
              <Card className="row-link-host w-full">
                <CardBody className="gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={fullName(c)} photoId={c.photoId} size="lg" label={false} className="flex-none" />
                    <div className="min-w-0">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <Link href={`/individuals/${c.id}`} className="row-link min-w-0 truncate font-semibold">{fullName(c)}</Link>
                        {intake && <StateLabel text={w.intakeLabel} tone="waiting" size="sm" />}
                      </div>
                      {where && <div className="truncate text-sm text-secondary">{where}</div>}
                    </div>
                  </div>
                  <dl className="flex flex-col gap-1.5 border-t border-base-300 pt-3 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-secondary">{t.field.bcba}</dt>
                      <dd className="flex min-w-0 items-center gap-2">
                        {c.bcba ? (
                          <>
                            <PersonAvatar name={c.bcba.name} photoId={c.bcbaPhotoId} size="xs" label={false} className="flex-none" />
                            <span className="truncate">{c.bcba.name}</span>
                          </>
                        ) : (
                          <span className="text-secondary">{t.field.notAssigned}</span>
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-secondary">{w.nextVisit}</dt>
                      <dd>
                        {c.nextVisit ? (
                          <Link href={`/visits/${c.nextVisit.id}`} className="link link-hover row-link-over">
                            {f.label(upcoming(c.nextVisit.start, today, lang))}
                          </Link>
                        ) : (
                          <span className="text-secondary">{w.noneBooked}</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-auto flex items-end justify-between gap-3 text-sm">
                    {next ? (
                      <>
                        <UnitsBar used={next.unitsUsed} authorized={next.unitsAuthorized} unit={next.unit} period={next.unitsPeriod} short />
                        <div className="flex flex-col items-end gap-0.5">
                          {state && <StateLabel {...state} size="sm" />}
                          <span className="whitespace-nowrap text-secondary">
                            {next.serviceKind ? words.service[next.serviceKind] : next.serviceName} · {w.ends(f.dateShort(next.endDate))}
                          </span>
                        </div>
                      </>
                    ) : c.crisisOnly ? (
                      <span className="text-secondary">{w.crisisLine}</span>
                    ) : flagMissing ? (
                      <StateLabel text={w.noOpenAuth} tone="warning" />
                    ) : (
                      <span className="text-secondary">{w.noOpenAuth}</span>
                    )}
                  </div>
                </CardBody>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
