import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { STAFF_SORT_START, type StaffSort, type StaffSummary } from "@tendline/contracts";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { monthShort } from "@/lib/billing";
import { credentialLine, languageList, roleList } from "@/lib/staff";
import { staffFormat, staffWords, type Lang, type StaffWords } from "@tendline/i18n";
import { staffColumns } from "./filters";

/** D-62: a one-word badge, and the same small line under it on every row: which credential, when, and how many more. */
export function Credentials({ s, lang, className = "w-52 items-start @max-xl:w-auto @max-xl:min-w-0" }: { s: StaffSummary; lang: Lang; className?: string }) {
  const w = staffWords(lang).visits.staff;
  // Expiry is only tracked for people who still work here.
  if (!s.active) return <span className="text-secondary">{w.notTracked}</span>;
  const line = credentialLine(s.credentials, lang);
  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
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
export function Hours({ m, t, stacked = true }: { m: StaffSummary["month"]; t: StaffWords["visits"]["staff"]; stacked?: boolean }) {
  if (!m) return <span className="text-secondary" aria-label={t.noVisits}>–</span>;
  if (m.target === null) return <span className="tabular-nums">{m.hours} h <span className="block text-sm text-secondary">{t.noTarget}</span></span>;
  const share = m.target > 0 ? Math.min(1, m.hours / m.target) : 0;
  return (
    <span className={`flex items-center gap-2.5 ${stacked ? "@xl:flex-col @xl:items-end @xl:gap-1" : ""}`}>
      <span className="whitespace-nowrap tabular-nums">{t.hoursOf(m.hours, m.target)}</span>
      <progress className="progress progress-primary h-1.5 w-20" value={share} max={1} aria-label={t.share(Math.round(share * 100))} />
    </span>
  );
}

/** Under a name: their job title, region and last day, joined by " · ". */
export function staffSub(s: StaffSummary, lang: Lang) {
  const t = staffWords(lang).visits.staff;
  // D-139: under All, a row says when the person no longer works here.
  return [s.active ? null : t.inactiveTab, s.title, s.region, s.leavesOn ? t.lastDayOn(staffFormat(lang).date(s.leavesOn)) : null].filter(Boolean).join(" · ");
}

/** The supervisor's photo or initials and name, or None. */
export function Supervisor({ s, lang }: { s: StaffSummary; lang: Lang }) {
  if (!s.supervisor) return <span className="text-secondary">{staffWords(lang).common.none}</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <PersonAvatar name={s.supervisor.name} photoId={s.supervisorPhotoId} size="xs" label={false} className="flex-none" />
      <span className="truncate">{s.supervisor.name}</span>
    </span>
  );
}

/**
 * STAFF-01 list, compact like Approvals: one or two short lines per cell. A narrow
 * screen stacks each person into a block; a wide one adds roles, the
 * supervisor and clients, and the widest the languages. PLAT-12, D-131: each person's photo or initials beside
 * their name, and the supervisor's beside the supervisor. Not async, so the search
 * (which runs in the browser) shows its matches in the same table.
 */
export function StaffTable({ people, month, lang }: { people: StaffSummary[]; month: string; lang: Lang }) {
  const words = staffWords(lang);
  const t = words.visits.staff;
  const columns = staffColumns(words, monthShort(month, lang));
  const head = (key: StaffSort, className = "whitespace-nowrap") => <SortHead column={columns[key]} start={STAFF_SORT_START} className={className} />;
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            {head("name")}
            {head("role", "hidden whitespace-nowrap @3xl:table-cell")}
            <th scope="col" className="hidden whitespace-nowrap @7xl:table-cell">{t.languages}</th>
            {head("supervisor", "hidden whitespace-nowrap @4xl:table-cell")}
            {head("caseload", "hidden whitespace-nowrap text-right @4xl:table-cell")}
            {head("hours", "whitespace-nowrap text-right")}
            {head("credentials")}
            <OpenHead label={words.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {people.map((s) => (
            <tr key={s.id} className="row-link-host">
              <th scope="row" className="w-full max-w-0 min-w-44 @max-xl:max-w-none">
                {/* D-64: the whole row opens the person. */}
                <div className="flex min-w-0 items-center gap-3">
                  <PersonAvatar name={s.name} photoId={s.photoId} size="sm" label={false} className="flex-none" />
                  <div className="flex min-w-0 flex-col">
                    <Link href={`/staff/${s.id}`} className="row-link min-w-0 truncate font-semibold">{s.name}</Link>
                    <span className="min-w-0 truncate text-sm font-normal text-secondary" title={staffSub(s, lang)}>{staffSub(s, lang)}</span>
                  </div>
                </div>
              </th>
              <td className="hidden whitespace-nowrap @3xl:table-cell">{roleList(s.roles, lang)}</td>
              {/* Short codes ("EN, PA") keep the column narrow; the full names are read out and show on hover. */}
              <td className="hidden whitespace-nowrap @7xl:table-cell">
                <span aria-hidden title={languageList(s.languages, lang)}>{s.languages.map((c) => c.toUpperCase()).join(", ")}</span>
                <span className="sr-only">{languageList(s.languages, lang)}</span>
              </td>
              <td className="hidden whitespace-nowrap @4xl:table-cell"><Supervisor s={s} lang={lang} /></td>
              {/* STAFF-01: clients they work on as BCBA or on the team; a dash for those who see no clients. */}
              <td className="hidden text-right tabular-nums @4xl:table-cell">
                {s.caseload > 0 || s.month ? s.caseload : <span className="text-secondary" aria-label={t.noClients}>–</span>}
              </td>
              <td data-label={t.hours(monthShort(month, lang))} className="@xl:text-right"><Hours m={s.month} t={t} /></td>
              <td data-label={t.credentials}><Credentials s={s} lang={lang} /></td>
              <OpenCell />
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
