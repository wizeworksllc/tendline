import Link from "next/link";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import type { StaffSummary } from "@tendline/contracts";
import { PersonAvatar } from "@/components/person-avatar";
import { monthShort } from "@/lib/billing";
import { languageList, roleList } from "@/lib/staff";
import { staffWords, type Lang } from "@tendline/i18n";
import { Credentials, Hours, staffSub, Supervisor } from "./staff-table";

/**
 * STAFF-01, D-131: the staff list's Cards view. A card holds what a row holds, in the same order: the photo or
 * initials, the name with title · region, then roles, languages, supervisor and individuals, then the hours
 * this month and the credential that needs attention first. D-64: the name's link covers the card.
 * Three across with room, two on a tablet, one on a phone.
 */
export function StaffCards({ people, month, lang }: { people: StaffSummary[]; month: string; lang: Lang }) {
  const words = staffWords(lang);
  const t = words.visits.staff;
  return (
    <div className="@container">
      <ul className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {people.map((s) => (
          <li key={s.id} className="flex">
            <Card className="row-link-host w-full">
              <CardBody className="gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <PersonAvatar name={s.name} photoId={s.photoId} size="lg" label={false} className="flex-none" />
                  <div className="min-w-0">
                    <Link href={`/staff/${s.id}`} className="row-link block truncate font-semibold">{s.name}</Link>
                    <div className="truncate text-sm text-secondary" title={staffSub(s, lang)}>{staffSub(s, lang)}</div>
                  </div>
                </div>
                <dl className="flex flex-col gap-1.5 border-t border-base-300 pt-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-secondary">{t.roles}</dt>
                    <dd className="min-w-0 truncate" title={roleList(s.roles, lang)}>{roleList(s.roles, lang)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-secondary">{t.languages}</dt>
                    <dd className="min-w-0 truncate">{languageList(s.languages, lang) || <span className="text-secondary">{words.common.none}</span>}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-secondary">{t.supervisor}</dt>
                    <dd className="min-w-0"><Supervisor s={s} lang={lang} /></dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-secondary">{t.clients}</dt>
                    <dd className="tabular-nums">{s.caseload > 0 || s.month ? s.caseload : <span className="text-secondary" aria-label={t.noClients}>–</span>}</dd>
                  </div>
                </dl>
                <div className="mt-auto flex items-end justify-between gap-3 text-sm">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-secondary">{t.hours(monthShort(month, lang))}</span>
                    <Hours m={s.month} t={t} stacked={false} />
                  </div>
                  <Credentials s={s} lang={lang} className="min-w-0 items-end text-right" />
                </div>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
