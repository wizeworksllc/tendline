import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { roleCan } from "@tendline/contracts";
import { CircleCheck } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { overdueNotes } from "@/app/reports/data";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.today.notesOverdue };
}

/** The API sends at most this many, oldest first. */
const API_LIMIT = 200;

/**
 * DASH-03, D-42: every note not signed the agency's hours after check-out,
 * oldest first. Today's "Notes overdue" panel shows three and opens this. An
 * Owner sees every one; a BCBA, the people they supervise. CLIENT-01: the
 * client is named as the API names them for this reader.
 */
export default async function NotesOverduePage() {
  const user = await currentUser();
  const roles = user?.roles ?? [];
  const owner = roles.includes("owner");
  if (!(owner || roles.includes("bcba")) || !roleCan(roles, "dashboards", "read")) notFound();
  const [report, { t: words, terms, f }] = await Promise.all([overdueNotes(!owner), getWords()]);
  const t = words.visits.today;
  const w = t.notesPage;
  const k = words.visits.table;

  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={report.items.length ? t.counted(t.notesOverdue, report.items.length) : t.notesOverdue} description={w.lede(report.hours)} />
      {report.items.length ? (
        <div className="@container flex flex-col gap-3">
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{k.consultant}</th>
                  <th scope="col">{k.client}</th>
                  <th scope="col">{w.checkedOut}</th>
                  <th scope="col">{w.note}</th>
                </tr>
              </thead>
              <tbody>
                {report.items.map((n) => (
                  <tr key={n.visitId} className="row-link-host">
                    <th scope="row">
                      <Link href={`/visits/${n.visitId}`} className="link link-hover font-semibold row-link">
                        {n.staff.name}
                      </Link>
                    </th>
                    <td data-label={k.client}>
                      <Link href={`/individuals/${n.client.id}`} className="link link-hover row-link-over">
                        {n.client.name}
                      </Link>
                    </td>
                    <td data-label={w.checkedOut} className="whitespace-nowrap tabular-nums">
                      {f.label(f.shortDay(n.checkedOut.day))}, {f.clock(n.checkedOut.time)}
                    </td>
                    <td className="whitespace-nowrap">
                      <StateLabel text={n.sentBack ? terms.visitStatus.sent_back : w.notSigned} tone="warning" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
          {report.items.length >= API_LIMIT && <p className="text-sm text-secondary">{w.oldest(API_LIMIT)}</p>}
        </div>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<CircleCheck aria-hidden />} title={t.noneOverdue} description={t.noneOverdueText(report.hours)} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
