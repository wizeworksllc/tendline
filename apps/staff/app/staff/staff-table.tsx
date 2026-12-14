import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { StaffSummary } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { monthShort } from "@/lib/billing";
import { credentialLine, languageList, roleList } from "@/lib/staff";
import type { StaffWords } from "@tendline/i18n";
import { getWords } from "@/lib/lang";

async function Credentials({ s }: { s: StaffSummary }) {
  const { lang, t } = await getWords();
  // Expiry is only tracked for people who still work here.
  if (!s.active) return <span className="text-secondary">{t.visits.staff.notTracked}</span>;
  const line = credentialLine(s.credentials, lang);
  return (
    <div className="flex flex-col items-start gap-1">
      <StateLabel text={line.text} tone={line.tone} />
      {line.name && <span>{line.name}</span>}
      {line.more > 0 && <span className="text-secondary">{t.visits.staff.andMore(line.more)}</span>}
    </div>
  );
}

/** DASH-04: hours this month against the target, as on the Hours report. */
function Hours({ m, t }: { m: StaffSummary["month"]; t: StaffWords["visits"]["staff"] }) {
  if (!m) return <span className="text-secondary" aria-label={t.noVisits}>–</span>;
  if (m.target === null) return <span className="tabular-nums">{m.hours} h <span className="block text-sm text-secondary">{t.noTarget}</span></span>;
  const share = m.target > 0 ? Math.min(1, m.hours / m.target) : 0;
  return (
    <span className="flex items-center gap-2.5 @xl:flex-col @xl:items-end @xl:gap-1">
      <span className="whitespace-nowrap tabular-nums">{t.hoursOf(m.hours, m.target)}</span>
      <progress className="progress progress-primary h-1.5 w-20" value={share} max={1} aria-label={t.share(Math.round(share * 100))} />
    </span>
  );
}

/** STAFF-01 list. A narrow screen stacks each person into a block; a wide one adds role, languages, supervisor, caseload and hours. */
export async function StaffTable({ people, month }: { people: StaffSummary[]; month: string }) {
  const { lang, t: words, f } = await getWords();
  const t = words.visits.staff;
  return (
    <Card>
      <Table hover stack="xl">
        <thead>
          <tr>
            <th scope="col">{t.name}</th>
            <th scope="col" className="hidden @3xl:table-cell">{t.roles}</th>
            <th scope="col" className="hidden @4xl:table-cell">{t.languages}</th>
            <th scope="col" className="hidden @5xl:table-cell">{t.supervisor}</th>
            <th scope="col" className="hidden text-right @4xl:table-cell">{t.clients}</th>
            <th scope="col" className="whitespace-nowrap text-right">{t.hours(monthShort(month, lang))}</th>
            <th scope="col">{t.credentials}</th>
          </tr>
        </thead>
        <tbody>
          {people.map((s) => (
            <tr key={s.id} className="@max-xl:relative">
              <th scope="row">
                {/* Stacked on a phone, the whole block opens the person. */}
                <Link href={`/staff/${s.id}`} className="link link-hover @max-xl:after:absolute @max-xl:after:inset-0">{s.name}</Link>
                <div className="font-normal text-secondary">{s.title}{s.region ? `, ${s.region}` : ""}</div>
                {s.leavesOn && <div className="font-normal text-secondary">{t.lastDayOn(f.date(s.leavesOn))}</div>}
              </th>
              <td className="hidden @3xl:table-cell">{roleList(s.roles, lang)}</td>
              <td className="hidden @4xl:table-cell">{languageList(s.languages, lang)}</td>
              <td className="hidden @5xl:table-cell">{s.supervisor?.name ?? <span className="text-secondary">{words.common.none}</span>}</td>
              <td className="hidden text-right tabular-nums @4xl:table-cell">
                {s.roles.includes("bcba") ? s.caseload : <span className="text-secondary" aria-label={t.notBcba}>–</span>}
              </td>
              <td data-label={t.hours(monthShort(month, lang))} className="@xl:text-right"><Hours m={s.month} t={t} /></td>
              <td><Credentials s={s} /></td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
