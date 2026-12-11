import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { StaffSummary } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { monthShort } from "@/lib/billing";
import { credentialLine, roleList } from "@/lib/staff";
import { getWords } from "@/lib/lang";

async function Credentials({ s }: { s: StaffSummary }) {
  const { lang } = await getWords();
  // Expiry is only tracked for people who still work here.
  if (!s.active) return <span className="text-secondary">Not tracked</span>;
  const line = credentialLine(s.credentials, lang);
  return (
    <div className="flex flex-col items-start gap-1">
      <StateLabel text={line.text} tone={line.tone} />
      {line.more > 0 && <span className="text-secondary">and {line.more} more</span>}
    </div>
  );
}

/** DASH-04: hours this month against the target, as on the Hours report. */
function Hours({ m }: { m: StaffSummary["month"] }) {
  if (!m) return <span className="text-secondary" aria-label="Does not deliver visits">–</span>;
  if (m.target === null) return <span className="tabular-nums">{m.hours} h <span className="block text-sm text-secondary">No target</span></span>;
  const share = m.target > 0 ? Math.min(1, m.hours / m.target) : 0;
  return (
    <span className="flex flex-col items-end gap-1">
      <span className="whitespace-nowrap tabular-nums">{m.hours} of {m.target} h</span>
      <progress className="progress progress-primary h-1.5 w-20" value={share} max={1} aria-label={`${Math.round(share * 100)}% of the month target`} />
    </span>
  );
}

/** STAFF-01 list. A narrow screen stacks each person into a block; a wide one adds role, supervisor, caseload and hours. */
export async function StaffTable({ people, month }: { people: StaffSummary[]; month: string }) {
  const { lang } = await getWords();
  return (
    <Card>
      <Table hover stack="xl">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col" className="hidden @3xl:table-cell">Roles</th>
            <th scope="col" className="hidden @5xl:table-cell">Supervisor</th>
            <th scope="col" className="hidden text-right @4xl:table-cell">Clients</th>
            <th scope="col" className="whitespace-nowrap text-right">Hours, {monthShort(month, lang)}</th>
            <th scope="col">Credentials</th>
          </tr>
        </thead>
        <tbody>
          {people.map((s) => (
            <tr key={s.id}>
              <th scope="row">
                <Link href={`/staff/${s.id}`} className="link link-hover">{s.name}</Link>
                <div className="font-normal text-secondary">{s.title}{s.region ? `, ${s.region}` : ""}</div>
              </th>
              <td className="hidden @3xl:table-cell">{roleList(s.roles, lang)}</td>
              <td className="hidden @5xl:table-cell">{s.supervisor?.name ?? <span className="text-secondary">None</span>}</td>
              <td className="hidden text-right tabular-nums @4xl:table-cell">
                {s.roles.includes("bcba") ? s.caseload : <span className="text-secondary" aria-label="Not a BCBA">–</span>}
              </td>
              <td data-label={`Hours, ${monthShort(month, lang)}`} className="text-right"><Hours m={s.month} /></td>
              <td><Credentials s={s} /></td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
