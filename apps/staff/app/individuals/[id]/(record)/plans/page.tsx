import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertActions, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { listSort, PLAN_STATUSES, PLAN_TYPES, sortRows, type PlanSummary } from "@tendline/contracts";
import { FileText } from "@tendline/ui/icons";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { StateLabel } from "@/components/state-label";
import { planTemplates } from "@/app/plans/data";
import { NewPlanDialog, ReviseDialog } from "@/app/plans/dialogs";

import { planState, planWhen, signatureCount } from "@/lib/plans";
import { getClient, getClientPlans, getReportDeadlines } from "../../../data";
import { HeldList } from "../../held-list";
import { ReportDeadlines } from "./report-deadlines";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { getWords } from "@/lib/lang";
import { TabLede } from "@/components/tab-lede";
import type { StaffWords } from "@tendline/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.plansTab.pageTitle };
}

// slop-ok: the columns of this one table
const KEYS = ["plan", "status", "signatures", "updated"] as const;
type Key = (typeof KEYS)[number];
const START = "status";

/** In use while a newer version is being written or signed: say which one consultants and families see. */
function inUseNote(items: PlanSummary[], w: StaffWords["clients"]["plansTab"]): { title: string; text: string; nextId: string } | null {
  for (const type of PLAN_TYPES) {
    const mine = items.filter((p) => p.type === type);
    const final = mine.find((p) => p.status === "final");
    const next = mine.find((p) => p.status === "draft" || p.status === "signing");
    if (final && next) {
      return {
        title: w.inUseTitle(final.version),
        text: w.inUseText(final.version, final.title, next.version),
        nextId: next.id,
      };
    }
  }
  return null;
}

/** CLIENT-02, CLIENT-04: every version of the client's plans, with which one is in use. */
export default async function ClientPlansPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string }> }) {
  const [{ id }, { sort }] = await Promise.all([params, searchParams]);
  const can = await rights();
  const [client, list, templates, deadlines] = await Promise.all([getClient(id), getClientPlans(id), planTemplates(), can.see.reportDeadlines ? getReportDeadlines(id) : null]);
  if (!client || !list) notFound();
  const now = await readerToday();
  const { lang, t } = await getWords();
  const w = t.clients.plansTab;
  // A plan type the client has no version of yet can be started here.
  const startable = templates.filter((t) => !list.items.some((p) => p.type === t.type));
  const note = inUseNote(list.items, w);
  // CLIENT-04: a plan in use can start its next version here, unless one is already being written or signed.
  const revisable = (p: PlanSummary) =>
    can.plans && client.status !== "discharged" && p.status === "final" && !list.items.some((o) => o.type === p.type && (o.status === "draft" || o.status === "signing"));
  const name = { id: client.id, firstName: client.firstName, lastName: client.lastName, preferredName: client.preferredName, uci: client.uci, status: client.status };

  const columns: Record<Key, SortColumn<Key>> = {
    plan: { key: "plan", label: w.plan, holds: "text" },
    status: { key: "status", label: t.clients.field.status, holds: "status" },
    signatures: { key: "signatures", label: w.signatures, holds: "number" },
    updated: { key: "updated", label: w.lastChange, holds: "date" },
  };
  const items = sortRows(list.items, listSort(sort, KEYS, START), {
    plan: (p) => `${p.title} ${p.version}`,
    status: (p) => PLAN_STATUSES.indexOf(p.status),
    signatures: (p) => (p.signatures.total ? p.signatures.signed / p.signatures.total : null),
    updated: (p) => `${p.updatedAt.day}T${p.updatedAt.time}`,
  });

  return (
    <div className="flex flex-col gap-page">
      <TabLede text={w.lede}>
        {startable.length > 0 && client.status !== "discharged" && can.plans && <NewPlanDialog templates={startable} clients={[name]} clientId={client.id} />}
      </TabLede>

      {note && (
        <PageNote color="info">
          <AlertContent>
            <AlertTitle>{note.title}</AlertTitle>
            <AlertDescription>{note.text}</AlertDescription>
          </AlertContent>
          {/* The new version marks each section that differs from the one in use. */}
          <AlertActions>
            <Link href={`/plans/${note.nextId}`} className="btn btn-sm">
              {w.showChanges}
            </Link>
          </AlertActions>
        </PageNote>
      )}

      {items.length ? (
        <HeldList
          rows={items.map((p) => ({ id: p.id, text: [p.title, t.clients.field.version(p.version), p.status === "final" ? w.inUse : planState(p, now, lang).text].join(" ") }))}
          find="findTitle"
          columns={Object.values(columns)}
          start={START}
          noMatch={w.noMatch}
        >
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  {KEYS.map((key) => <SortHead key={key} column={columns[key]} start={START} />)}
                  <th scope="col" className="w-px">
                    <span className="sr-only">{w.actions}</span>
                  </th>
                  <OpenHead label={t.shared.index.open} />
                </tr>
              </thead>
              <tbody>
                {items.map((p) => {
                  const state = planState(p, now, lang);
                  return (
                  <RowShown key={p.id} id={p.id}>
                  <tr className="row-link-host">
                    <th scope="row" className="font-normal">
                      <Link href={`/plans/${p.id}`} className="row-link font-semibold">{p.title}</Link>
                      <div className="text-sm text-secondary">{t.clients.field.version(p.version)}</div>
                    </th>
                    <td>
                      {/* The final version is the one consultants and families see. */}
                      <StateLabel tone={state.tone} text={p.status === "final" && state.tone === "ok" ? w.inUse : state.text} />
                    </td>
                    <td data-label={w.signatures} className="tabular-nums">{signatureCount(p, lang)}</td>
                    <td data-label={w.lastChange}>{planWhen(p, now, lang)}</td>
                    <td className="whitespace-nowrap text-end">{revisable(p) && <span className="row-link-over inline-block"><ReviseDialog plan={p} due={state.tone !== "ok"} /></span>}</td>
                    <OpenCell />
                  </tr>
                  </RowShown>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        </HeldList>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<FileText aria-hidden />} title={w.none} description={w.noneText} />
          </CardBody>
        </Card>
      )}

      {deadlines && <ReportDeadlines clientId={client.id} data={deadlines} today={now} canWrite={can.reportDeadlines} open={client.status !== "discharged"} />}
    </div>
  );
}
