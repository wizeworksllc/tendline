import Link from "next/link";
import { Table } from "@wizeworks/silicaui-react";
import type { TeamNoteRow } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { TONE } from "@/app/individuals/[id]/visits-table";

/**
 * VISIT-20 (D-128): submitted individual notes as rows, the same on an
 * individual's Notes tab and a facility's page. `individual` adds who each
 * note is about; someone the reader does not work with shows by initials.
 */
export async function NotesTable({ rows, today, href, individual = false }: { rows: TeamNoteRow[]; today: string; href: (n: TeamNoteRow) => string; individual?: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.clients.notes;
  return (
    <Table size="sm" stack="2xl">
      <thead>
        <tr>
          <th scope="col">{w.date}</th>
          {individual && <th scope="col">{w.individual}</th>}
          <th scope="col">{w.service}</th>
          <th scope="col">{w.writer}</th>
          <th scope="col">{w.state}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((n) => (
          <tr key={n.noteId} className="row-link-host">
            <th scope="row" className="whitespace-nowrap">
              <Link href={href(n)} className="link link-hover row-link">
                {n.start.day === today ? t.common.today : f.label(f.shortDay(n.start.day))}
              </Link>
            </th>
            {individual && <td className="whitespace-nowrap">{n.client ? `${n.client.firstName} ${n.client.lastName}` : n.initials}</td>}
            <td>{n.service}</td>
            <td className="whitespace-nowrap">{n.staff.name}</td>
            <td>{n.status ? <StateLabel text={terms.visitStatus[n.status]} tone={TONE[n.status]} /> : <StateLabel text={w.noVisit} tone="muted" />}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
