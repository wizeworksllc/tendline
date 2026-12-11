import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { StaffSummary } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { credentialLine, roleList } from "@/lib/staff";

function Credentials({ s }: { s: StaffSummary }) {
  // Expiry is only tracked for people who still work here.
  if (!s.active) return <span className="text-secondary">Not tracked</span>;
  const line = credentialLine(s.credentials);
  return (
    <div className="flex flex-col items-start gap-1">
      <StateLabel text={line.text} tone={line.tone} />
      {line.more > 0 && <span className="text-secondary">and {line.more} more</span>}
    </div>
  );
}

/** STAFF-01 list. A narrow screen stacks each person into a block; a wide one adds role, supervisor and caseload. */
export function StaffTable({ people }: { people: StaffSummary[] }) {
  return (
    <Card>
      <Table hover stack="xl">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col" className="hidden @3xl:table-cell">Roles</th>
            <th scope="col" className="hidden @5xl:table-cell">Supervisor</th>
            <th scope="col" className="hidden text-right @4xl:table-cell">Clients</th>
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
              <td className="hidden @3xl:table-cell">{roleList(s.roles)}</td>
              <td className="hidden @5xl:table-cell">{s.supervisor?.name ?? <span className="text-secondary">None</span>}</td>
              <td className="hidden text-right tabular-nums @4xl:table-cell">
                {s.roles.includes("bcba") ? s.caseload : <span className="text-secondary" aria-label="Not a BCBA">–</span>}
              </td>
              <td><Credentials s={s} /></td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
