import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { StaffSummary } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { monthShort } from "@/lib/billing";
import { credentialLine, languageList, roleList } from "@/lib/staff";
import type { StaffWords } from "@tendline/i18n";
import { getWords } from "@/lib/lang";

/** D-62: a one-word badge, and the same small line under it on every row: which credential, when, and how many more. */
async function Credentials({ s }: { s: StaffSummary }) {
  const { lang, t } = await getWords();
  const w = t.visits.staff;
  // Expiry is only tracked for people who still work here.
  if (!s.active) return <span className="text-secondary">{w.notTracked}</span>;
  const line = credentialLine(s.credentials, lang);
  return (
    <div className="flex w-52 flex-col items-start gap-0.5 @max-xl:w-auto @max-xl:min-w-0">
      <StateLabel text={line.text} tone={line.tone} />
      {line.name && (
        // S36: one line, so a row stays two lines high. The credential words may cut; "+1 more" never does.
        <span className="flex w-full min-w-0 gap-1 text-sm text-secondary" title={w.credentialDetail(line.name, line.when)}>
          <span className="min-w-0 truncate">{w.credentialDetail(line.name, line.when)}</span>
          {line.more > 0 && <span className="shrink-0 whitespace-nowrap">· {w.plusMore(line.more)}</span>}
        </span>
      )}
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

/**
 * STAFF-01 list, compact like Approvals: one or two short lines per cell. A narrow
 * screen stacks each person into a block; a wide one adds roles, languages,
 * supervisor and clients.
 */
export async function StaffTable({ people, month }: { people: StaffSummary[]; month: string }) {
  const { lang, t: words, f } = await getWords();
  const t = words.visits.staff;
  const sub = (s: StaffSummary) => [s.title, s.region, s.leavesOn ? t.lastDayOn(f.date(s.leavesOn)) : null].filter(Boolean).join(" · ");
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <th scope="col" className="whitespace-nowrap">{t.name}</th>
            <th scope="col" className="hidden whitespace-nowrap @3xl:table-cell">{t.roles}</th>
            <th scope="col" className="hidden whitespace-nowrap @5xl:table-cell">{t.languages}</th>
            <th scope="col" className="hidden whitespace-nowrap @4xl:table-cell">{t.supervisor}</th>
            <th scope="col" className="hidden whitespace-nowrap text-right @4xl:table-cell">{t.clients}</th>
            <th scope="col" className="whitespace-nowrap text-right">{t.hours(monthShort(month, lang))}</th>
            <th scope="col" className="whitespace-nowrap">{t.credentials}</th>
          </tr>
        </thead>
        <tbody>
          {people.map((s) => (
            <tr key={s.id} className="row-link-host">
              <th scope="row" className="w-full max-w-0 min-w-44 @max-xl:max-w-none">
                {/* D-64: the whole row opens the person. */}
                <div className="flex min-w-0 flex-col">
                  <Link href={`/staff/${s.id}`} className="row-link min-w-0 truncate font-semibold">{s.name}</Link>
                  <span className="min-w-0 truncate text-sm font-normal text-secondary" title={sub(s)}>{sub(s)}</span>
                </div>
              </th>
              <td className="hidden whitespace-nowrap @3xl:table-cell">{roleList(s.roles, lang)}</td>
              {/* Short codes ("EN, PA") keep the column narrow; the full names are read out and show on hover. */}
              <td className="hidden whitespace-nowrap @5xl:table-cell">
                <span aria-hidden title={languageList(s.languages, lang)}>{s.languages.map((c) => c.toUpperCase()).join(", ")}</span>
                <span className="sr-only">{languageList(s.languages, lang)}</span>
              </td>
              <td className="hidden whitespace-nowrap @4xl:table-cell">{s.supervisor?.name ?? <span className="text-secondary">{words.common.none}</span>}</td>
              {/* STAFF-01: clients they work on as BCBA or on the team; a dash for those who see no clients. */}
              <td className="hidden text-right tabular-nums @4xl:table-cell">
                {s.caseload > 0 || s.month ? s.caseload : <span className="text-secondary" aria-label={t.noClients}>–</span>}
              </td>
              <td data-label={t.hours(monthShort(month, lang))} className="@xl:text-right"><Hours m={s.month} t={t} /></td>
              <td data-label={t.credentials}><Credentials s={s} /></td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
