import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Breadcrumb } from "@wizeworks/silicaui-react";
import { CLIENT_TABS, MAX_PINS, type ClientTab } from "@tendline/contracts";
import { PhoneCall, Siren } from "@tendline/ui/icons";
import { visitOptions } from "@/app/visits/data";
import { ScheduleVisitDialog } from "@/app/visits/dialogs";
import { fullName, STATUS_COLOR } from "@/lib/clients";
import { ageOn } from "@/lib/format";
import { ClientMoreMenu } from "@/components/pin-button";
import { getPins } from "@/lib/api";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { getClient } from "../data";
import { StatusMenu } from "../dialogs";
import { ClientTabs } from "./client-tabs";
import { MaskedUci } from "@/components/masked-uci";
import { PersonAvatar } from "@/components/person-avatar";
import { readerToday } from "@/lib/zone";

/**
 * CLIENT-01: every tab of a client's record shares this header: who the client
 * is, the record's main actions, and the tabs. Each tab is its own URL.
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
    ...(client.crisisOnly ? (["profile", "visits", "notes", "goals", "authorizations", "documents", "team"] as const) : []),
    ...(can.see.visits ? [] : (["visits"] as const)),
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
  const facts = [
    w.age(ageOn(client.dob, now)),
    rc,
    terms.language[client.language],
    ...client.services.map((s) => terms.serviceLong[s]),
  ];

  return (
    <article aria-labelledby="client-name" className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/individuals">{t.clients.list.title}</Link></li>
        <li><span aria-current="page">{fullName(client)}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          <PersonAvatar name={fullName(client)} photoId={client.photoId} size="lg" label={false} className="max-sm:hidden" />
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 id="client-name">
                {fullName(client)}
                {client.preferredName && <span className="font-normal text-secondary"> ({client.preferredName})</span>}
              </h1>
              <Badge variant="soft" color={STATUS_COLOR[client.status]}>{terms.clientStatus[client.status]}</Badge>
            </div>
            <p className="text-secondary">
              {facts.join(" · ")}
              {client.uci && <span className="whitespace-nowrap"> · UCI <MaskedUci uci={client.uci} /></span>}
            </p>
          </div>
        </div>
        {/* On a phone the actions share the width, as in every page header, and More stays beside Change status. */}
        <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1 max-sm:[&_a]:px-3 max-sm:[&_button]:px-3">
          {client.crisisPlanId && can.see.plans && (
            <Link href={`/plans/${client.crisisPlanId}`} className="btn">
              <Siren aria-hidden />
              {w.openCrisisPlan}
            </Link>
          )}
          {client.status !== "discharged" && can.crisisLog && (
            <Link href={`/crisis/new?client=${client.id}`} className="btn">
              <PhoneCall aria-hidden />
              {w.logCrisisCall}
            </Link>
          )}
          {bookable && <ScheduleVisitDialog options={bookable} day={now} clientId={client.id} />}
          {/* D-65: at most three buttons in the header; the pin waits behind More, last. */}
          {(canPin || can.clientEdit) && (
            <div className="flex gap-2 max-sm:[&>:first-child:not(:last-child)]:flex-1">
              {can.clientEdit && <StatusMenu client={client} />}
              <ClientMoreMenu clientId={client.id} pinned={pinned} canPin={canPin} photo={can.clientEdit ? { name: fullName(client), photoId: client.photoId, consent: client.photoConsent } : null} />
            </div>
          )}
        </div>
      </header>

      <ClientTabs id={client.id} counts={client.counts} tabs={tabs} />
      {children}
    </article>
  );
}
