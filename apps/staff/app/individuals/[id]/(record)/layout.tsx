import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@wizeworks/silicaui-react";
import { CLIENT_TABS, MAX_PINS, type ClientTab } from "@tendline/contracts";
import { PhoneCall, Siren } from "@tendline/ui/icons";
import { visitOptions } from "@/app/visits/data";
import { scheduleHref } from "@/app/visits/schedule-link";
import { AddLogLink } from "@/components/add-log-link";
import { SetUp } from "@/components/settings/set-up";
import { fullName, STATUS_COLOR } from "@/lib/clients";
import { ageOn } from "@/lib/format";
import { getPins } from "@/lib/api";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { getClient } from "../../data";
import { ClientTabs } from "../client-tabs";
import { ClientRecordMenu } from "../record-menu";
import { MaskedUci } from "@/components/masked-uci";
import { PersonAvatar } from "@/components/person-avatar";
import { PageCrumbs, RecordHeader } from "@/components/record-parts";
import { readerToday } from "@/lib/zone";

/**
 * CLIENT-01, D-131: every tab of an individual's record shares this frame: the
 * breadcrumb, who they are, the record's buttons (Edit, the main job, More) and
 * the tabs. Each tab is its own URL.
 */
export default async function ClientLayout({ params, children }: { params: Promise<{ id: string }>; children: React.ReactNode }) {
  const { id } = await params;
  const client = await getClient(id);
  if (!client) notFound();
  const [can, user, pins] = await Promise.all([rights(), currentUser(), getPins()]);
  // NAV-08: a full sidebar offers no new pin; Settings, Sidebar lists the pins to take one off.
  const pinned = pins.some((p) => p.clientId === client.id);
  const canPin = user?.id != null && client.status !== "discharged" && (pinned || pins.length < MAX_PINS);
  const options = client.status === "active" && can.schedule && !client.crisisOnly ? await visitOptions() : null;
  // A client seen only from the crisis line shows what the call needs: their plans, calls and contacts.
  const hidden: ClientTab[] = [
    ...(client.crisisOnly ? (["profile", "service-logs", "notes", "goals", "authorizations", "documents", "team"] as const) : []),
    ...(can.see.visits ? [] : (["service-logs"] as const)),
    ...(can.see.notes ? [] : (["notes"] as const)),
    ...(can.see.plans ? [] : (["plans"] as const)),
    ...(can.see.goals ? [] : (["goals"] as const)),
    ...(can.see.authorizations ? [] : (["authorizations"] as const)),
    ...(can.see.crisisCalls ? [] : (["crisis-calls"] as const)),
  ];
  const tabs = CLIENT_TABS.filter((t) => !hidden.includes(t));
  const bookable = options?.clients.some((c) => c.id === client.id) ? options : null;
  const rc = client.regionalCenter.shortName ?? client.regionalCenter.name;
  const now = await readerToday();
  const { t, terms } = await getWords();
  const w = t.clients.record;
  const name = fullName(client);
  const facts = [
    w.age(ageOn(client.dob, now)),
    rc,
    terms.language[client.language],
    ...client.services.map((s) => terms.serviceLong[s]),
  ];

  // D-131, D-146: Set up, the main job, then More. Adding a service log is the
  // main job; Edit and Schedule visit are first behind More. A
  // record seen from the crisis line has a crisis call instead, and the crisis
  // plan takes Edit's place. Everything else waits behind More.
  const canLog = client.status !== "discharged" && can.crisisLog;
  const logHref = `/crisis/new?client=${client.id}`;
  const crisisPlan = client.crisisPlanId && can.see.plans ? `/plans/${client.crisisPlanId}` : null;
  const editable = can.clientEdit && !client.crisisOnly;
  const planInHeader = !editable && crisisPlan !== null;
  const callInHeader = !bookable && canLog;
  const logging = bookable !== null;
  const editInMenu = editable && logging && can.settings;
  const editHref = `/individuals/${client.id}/profile/edit`;

  return (
    <article aria-labelledby="client-name" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.clients.list.title, href: "/individuals" }, { label: name }]} />

      <RecordHeader
        titleId="client-name"
        title={name}
        aside={client.preferredName ? `(${client.preferredName})` : undefined}
        photo={<PersonAvatar name={name} photoId={client.photoId} size="lg" label={false} />}
        badge={<Badge variant="soft" color={STATUS_COLOR[client.status]}>{terms.clientStatus[client.status]}</Badge>}
        facts={
          <>
            {facts.join(" · ")}
            {client.uci && <span className="whitespace-nowrap"> · UCI <MaskedUci uci={client.uci} /></span>}
          </>
        }
        actions={
          <>
            {logging && can.settings && <SetUp page="individuals" />}
            {editable && !editInMenu && <Link href={editHref} className="btn">{t.common.edit}</Link>}
            {planInHeader && crisisPlan && (
              <Link href={crisisPlan} className="btn">
                <Siren aria-hidden />
                {w.openCrisisPlan}
              </Link>
            )}
            {logging && <AddLogLink start={{ client: client.id }} />}
            {callInHeader && (
              <Link href={logHref} className="btn btn-primary">
                <PhoneCall aria-hidden />
                {w.logCrisisCall}
              </Link>
            )}
            <ClientRecordMenu
              client={{ id: client.id, name, status: client.status }}
              links={[...(editInMenu ? [{ label: t.common.edit, href: editHref }] : []), ...(logging ? [{ label: t.visits.dialogs.schedule, href: scheduleHref({ client: client.id }) }] : [])]}
              crisisPlan={planInHeader ? null : crisisPlan}
              logCall={canLog && !callInHeader ? logHref : null}
              canStatus={can.clientEdit}
              pin={canPin ? { pinned } : null}
              photo={can.clientEdit ? { photoId: client.photoId, consent: client.photoConsent } : null}
            />
          </>
        }
      />

      <ClientTabs id={client.id} counts={client.counts} tabs={tabs} />
      {children}
    </article>
  );
}
