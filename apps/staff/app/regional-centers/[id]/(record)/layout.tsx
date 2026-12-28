import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@wizeworks/silicaui-react";
import { CENTER_TABS, type CenterTab } from "@tendline/contracts";
import { ActAlerts } from "@/components/act-list";
import { AddVisitLink } from "@/app/visits/add-visit-link";
import { PersonAvatar } from "@/components/person-avatar";
import { recentLogs, recentNotes } from "@/components/record-lists/data";
import { PageCrumbs, RecordHeader } from "@/components/record-parts";
import { RecordTabs } from "@/components/record-tabs";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerTab, centerTodo, whereLine } from "../../centers";
import { getCenterPage } from "../../data";
import { CenterEdit, CenterMenu } from "../../dialogs";

/**
 * PLAT-07 (D-114, D-161): every tab of a Regional Center's record shares this frame: the breadcrumb, the center and its
 * buttons, what to do in the pill, and the tabs. Each tab is its own URL; one the reader may not open is not there.
 */
export default async function CenterLayout({ params, children }: { params: Promise<{ id: string }>; children: React.ReactNode }) {
  const [{ id }, can, { lang, t }] = await Promise.all([params, rights(), getWords()]);
  const c = await getCenterPage(id);
  if (!c) notFound();
  const w = t.office.centers;
  const scope = { of: "center", id } as const;
  const [logs, notes] = await Promise.all([can.see.visits ? recentLogs(scope) : null, can.see.notes ? recentNotes(scope) : null]);
  // null: the reader may not open it.
  const counts: Record<Exclude<CenterTab, "overview">, number | null> = {
    individuals: c.activeClients,
    "service-logs": logs && logs.total,
    notes: notes && notes.total,
    authorizations: can.see.authorizations ? c.counts.authorizations : null,
    services: c.services.length,
    invoices: c.counts.invoices,
  };
  const logging = can.schedule && c.active;
  return (
    <article aria-labelledby="center-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: w.title, href: "/regional-centers" }, { label: c.name }]} />

      <RecordHeader
        titleId="center-title"
        title={c.name}
        photo={<PersonAvatar name={c.name} photoId={null} shape="rounded" size="lg" label={false} />}
        badge={!c.active && <Badge color="neutral" variant="soft">{w.inactive}</Badge>}
        facts={whereLine(c, lang)}
        actions={
          <>
            {logging ? <SetUp page="regionalCenters" /> : can.settings && <CenterEdit center={c} />}
            {!(logging && can.settings) && <Link href={`/billing/${c.id}`} className={logging ? "btn" : "btn btn-primary"}>{w.openWorksheet}</Link>}
            {/* D-146: the main job; Edit and the worksheet wait behind More. */}
            {logging && <AddVisitLink start={{ center: c.id }} />}
            {can.settings && <CenterMenu center={c} worksheet={logging ? `/billing/${c.id}` : null} />}
          </>
        }
      />

      <ActAlerts name={`center-${c.id}`} lines={centerTodo(c, can, lang)} />
      <RecordTabs
        label={t.clients.record.tabs}
        tabs={CENTER_TABS.flatMap((tab) => {
          const count = tab === "overview" ? undefined : counts[tab];
          return count === null ? [] : [{ key: tab, label: t.office.records.tab[tab], href: centerTab(c.id, tab), ...(count === undefined ? {} : { count }) }];
        })}
      />
      {children}
    </article>
  );
}
