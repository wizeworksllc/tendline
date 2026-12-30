import { notFound } from "next/navigation";
import { Badge } from "@wizeworks/silicaui-react";
import { PARTNER_TABS, type PartnerTab } from "@tendline/contracts";
import { ActAlerts } from "@/components/act-list";
import { AddVisitLink } from "@/app/visits/add-visit-link";
import { PersonAvatar } from "@/components/person-avatar";
import { recentLogs, recentNotes } from "@/components/record-lists/data";
import { PageCrumbs, RecordHeader } from "@/components/record-parts";
import { RecordTabs } from "@/components/record-tabs";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPartner, getPartnerAuthorizations, getPartnerServices, getSessions } from "../../data";
import { partnerPage, partnerTab, partnerTodo } from "../../partners";
import { PartnerMenu } from "../partner-menu";
import { partnerIncidents } from "../partner-incidents";

/**
 * VISIT-17 (D-111, D-161): every tab of a community partner's record shares this frame: the breadcrumb, the place and
 * its buttons, what to do in the pill, and the tabs. Each tab is its own URL; one the reader may not open is not there.
 */
export default async function PartnerLayout({ params, children }: { params: Promise<{ id: string }>; children: React.ReactNode }) {
  const [{ id }, can, { lang, t, terms }] = await Promise.all([params, rights(), getWords()]);
  const one = await getPartner(id);
  if (!one) notFound();
  const f = one.facility;
  const scope = { of: "facility", id } as const;
  const [logs, notes, incidents, sessions, services, auths] = await Promise.all([
    can.see.visits ? recentLogs(scope) : null,
    can.see.notes ? recentNotes(scope) : null,
    one.incidents ? partnerIncidents(id) : null,
    // Sessions are part of the schedule, which billing does not read.
    can.see.visits ? getSessions(id) : null,
    getPartnerServices(id),
    can.see.authorizations ? getPartnerAuthorizations(id) : null,
  ]);
  // null: the reader may not open it.
  const counts: Record<Exclude<PartnerTab, "overview">, number | null> = {
    individuals: one.individuals.length,
    "service-logs": logs && logs.total,
    notes: notes && notes.total,
    // D-179: what the partner pays for, and the authorizations on it.
    authorizations: auths && auths.items.length,
    services: services && services.services.length,
    incidents: incidents && incidents.counts.all,
    sessions: sessions && sessions.items.length,
  };
  return (
    <article aria-labelledby="partner-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.settings.facilities.list, href: "/community-partners" }, { label: f.name }]} />

      <RecordHeader
        titleId="partner-title"
        title={f.name}
        photo={<PersonAvatar name={f.name} photoId={f.photoId} shape="rounded" size="lg" label={false} />}
        badge={!f.active && <Badge color="neutral" variant="soft">{t.settings.facilities.inactive}</Badge>}
        facts={t.office.partners.kindIn(terms.facilityType[f.type], f.city)}
        actions={
          <>
            <SetUp page="communityPartners" />
            {/* D-146: the main job; the photo (PLAT-12), Edit and Schedule session wait behind More. */}
            {f.active && <AddVisitLink start={{ facility: f.id }} />}
            {can.settings && (
              <PartnerMenu
                whose={{ owner: "facilities", id: f.id, name: f.name, photoId: f.photoId }}
                links={[
                  { label: t.common.edit, href: `${partnerPage(f.id)}/edit` },
                  ...(f.active && sessions ? [{ label: t.settings.facilities.schedule, href: `${partnerPage(f.id)}/sessions/new` }] : []),
                ]}
              />
            )}
          </>
        }
      />

      <ActAlerts name={`partner-${f.id}`} lines={partnerTodo(one, can, lang)} />
      <RecordTabs
        label={t.clients.record.tabs}
        tabs={PARTNER_TABS.flatMap((tab) => {
          const count = tab === "overview" ? undefined : counts[tab];
          return count === null ? [] : [{ key: tab, label: t.office.records.tab[tab], href: partnerTab(f.id, tab), ...(count === undefined ? {} : { count }) }];
        })}
      />
      {children}
    </article>
  );
}
