import { PageNote } from "@tendline/ui/page-note";
import { PageAlerts } from "@tendline/ui/alerts";
import Link from "next/link";
import { AlertContent, AlertDescription, AlertTitle, Button, Card, CardBody, EmptyState, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { type Authorization, type ClientAvailability, type ClientContacts, type ClientDetail, type ClientDiagnoses, type ClientGoals, type ClientOverview, type ClientTeam, type IncidentList, type VendorService, type VisitSummary } from "@tendline/contracts";
import { hoursWords, listPageWords } from "@tendline/i18n";
import { clientWeekLines } from "@tendline/ui/week-lines";
import { WeekHoursDialog } from "@/components/week-hours";
import { saveClientHours } from "./actions";
import { CalendarDays, FileText, Phone, ShieldAlert, Target } from "@tendline/ui/icons";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { addVisitHref } from "@/app/visits/schedule-link";
import { Definitions, Muted } from "@/components/definitions";
import { PersonAvatar } from "@/components/person-avatar";
import { RecentLogs, RecentNotes, SHORT_ROWS } from "@/components/record-lists/record-lists";
import { StateLabel } from "@/components/state-label";
import { planState } from "@/lib/plans";
import type { Rights } from "@/lib/rights";
import { upcoming } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { renewalNote } from "@/lib/renewal";
import { AuthorizationsTable } from "./[id]/authorizations-table";
import { ComingVisitsTable } from "./[id]/coming-visits";
import { GoalsTable } from "./[id]/goals-table";
import { ClientIncidentsTable } from "./[id]/incidents-table";
import { CoordinatorDialog } from "./dialogs";
import { RecordColumns, RecordSection } from "@/components/record-parts";
import { IssueCardButton } from "./card-dialogs";

/**
 * layout.md, Section headers: a heading's link that goes somewhere ("See all 21") is a text link,
 * a full 44 px tap target on a phone. One that changes something or opens a dialog ("Edit", "Change",
 * "Print") is the small default button, even when it is a link to the page that does it.
 */
export const SECTION_LINK = "link link-hover inline-flex min-h-11 items-center text-sm sm:min-h-0";
/** A section's one small button when it opens a page: "Edit", "Change", "Print". */
export const EDIT_LINK = "btn btn-sm max-sm:min-h-11";
/** AUTH-06: whether an authorization needs a renewal request now: it ends within 30 days, or runs out first at the current pace. */
export async function needsRenewal(a: Authorization, pace: ClientOverview["pace"], today: string): Promise<boolean> {
  const { lang } = await getWords();
  return renewalNote(a, pace, today, lang) !== null;
}

/** AUTH-06: the renewal warning, in the pill on Overview and on the Authorizations tab. Its link opens the renewal request panel. */
export async function RenewalAlert({ client, pace, today }: { client: ClientDetail; pace: ClientOverview["pace"]; today: string }) {
  const { lang, t } = await getWords();
  const first = client.authorizations.find((a) => a.status !== "ended");
  const note = first ? renewalNote(first, pace, today, lang) : null;
  if (!note || !first) return null;
  return (
    <PageAlerts
      name={`renewal-${client.id}`}
      groups={[
        {
          key: "renewal",
          title: t.clients.record.renewalTitle,
          tone: "warning",
          ids: [first.id],
          items: [
            {
              id: first.id,
              title: t.clients.record.renewalTitle,
              text: note,
              act: { label: first.renewalRequests.length ? t.clients.renewal.open : t.clients.renewal.write, href: `/individuals/${client.id}/authorizations#renewal-${first.id}` },
            },
          ],
        },
      ]}
    />
  );
}

/** AUTH-01 (D-131): an authorization has five fields, in a modal (D-152). A center with no vendored service has nothing to authorize yet. */
export async function AddAuthorizationLink({ clientId, ready, size }: { clientId: string; ready: boolean; size?: "sm" }) {
  const w = (await getWords()).t.clients.dialogs;
  if (!ready) {
    return (
      <Button disabled title={w.needsService} size={size} className={size ? "max-sm:min-h-11" : undefined}>
        {w.addAuthorization}
      </Button>
    );
  }
  return (
    <Link href={`/individuals/${clientId}/authorizations/new`} className={size ? EDIT_LINK : "btn"}>
      {w.addAuthorization}
    </Link>
  );
}

/** One of Overview's lists with nothing in it. */
function Nothing({ icon, title, text }: { icon?: React.ReactNode; title: string; text?: string }) {
  return (
    <Card>
      <CardBody>
        <EmptyState size="sm" {...(icon ? { icon } : {})} title={title} {...(text ? { description: text } : {})} />
      </CardBody>
    </Card>
  );
}

/**
 * CLIENT-01, D-131, D-161: the record's first tab. The main column holds the
 * record's lists, the first three rows of each with the way to its own tab:
 * authorizations, coming visits, service logs, notes, goals, incidents. The side
 * column holds the plans and the record's facts as cards, each with its one
 * small button. Someone who sees the record from the crisis line gets the plans
 * in the main column and nothing of the rest.
 */
export async function ClientRecord({
  client,
  overview,
  today,
  team,
  contacts,
  services,
  diagnoses,
  can,
  hours,
  coming,
  goals,
  incidents,
  bookable,
}: {
  client: ClientDetail;
  overview: ClientOverview;
  today: string;
  team: ClientTeam;
  contacts: ClientContacts;
  services: VendorService[];
  /** CLIENT-09: null when the reader may not see them. */
  diagnoses: ClientDiagnoses | null;
  can: Rights;
  /** SCHED-04: the client's times; null when the reader may not see them. */
  hours: ClientAvailability | null;
  /** VISIT-01: the next booked visits and how many there are; null when the reader may not see visits. */
  coming: { items: VisitSummary[]; total: number } | null;
  /** GOAL-01: null when the reader may not see them. */
  goals: ClientGoals | null;
  /** QA-02: null from the crisis line. */
  incidents: Pick<IncidentList, "items" | "counts"> | null;
  /** The reader may book a visit for them. */
  bookable: boolean;
}) {
  const { lang, t, terms, f } = await getWords();
  const w = t.clients.record;
  const k = t.clients.field;
  const crisisOnly = client.crisisOnly;
  const rc = client.regionalCenter.shortName ?? client.regionalCenter.name;
  const open = client.authorizations.filter((a) => a.status !== "ended");
  const shownAuths = open.slice(0, SHORT_ROWS);
  const base = `/individuals/${client.id}`;
  const seeAll = (n: number, tab: string, always = true) => (n > (always ? 0 : SHORT_ROWS) ? { href: `${base}/${tab}`, label: listPageWords(lang).record.seeAll(n) } : null);
  const scope = { of: "client", id: client.id } as const;
  const g = t.clinical.goals;
  const q = t.quality.incidents;
  const people = [
    { id: "bcba", name: team.bcba?.name ?? null, does: w.bcbaSupervisor },
    ...team.members.filter((m) => m.endedOn === null).map((m) => ({ id: m.id, name: m.staff.name, does: [terms.caseRole[m.role], m.note].filter(Boolean).join(" · ") })),
  ];

  const plans = (
    <RecordSection id="plans" title={w.plans} all={seeAll(client.counts.plans, "plans")} card={false}>
      {overview.plans.length ? (
        <Card>
          <Table size="sm">
            <caption className="sr-only">{w.plans}</caption>
            <thead>
              <tr>
                <th scope="col">{t.clients.plansTab.plan}</th>
                <th scope="col">{t.clients.field.status}</th>
                <OpenHead label={t.shared.index.open} />
              </tr>
            </thead>
            <tbody>
              {overview.plans.slice(0, SHORT_ROWS).map((p) => (
                <tr key={p.id} className="row-link-host">
                  <th scope="row" className="w-full font-normal">
                    <Link href={`/plans/${p.id}`} className="row-link font-semibold">{p.title}</Link>
                    <span className="block text-sm text-secondary">{k.version(p.version)}</span>
                  </th>
                  <td><StateLabel {...planState(p, today, lang)} /></td>
                  <OpenCell />
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : (
        <Nothing icon={<FileText aria-hidden />} title={w.noPlans} text={can.plans ? w.noPlansWrite : w.noPlansRead} />
      )}
    </RecordSection>
  );

  const main = crisisOnly ? (
    plans
  ) : (
    <>
      <RecordSection
        id="auths"
        title={w.authorizations}
        all={client.authorizations.length > shownAuths.length ? seeAll(client.authorizations.length, "authorizations") : null}
        action={client.status !== "discharged" && can.authorizations ? <AddAuthorizationLink clientId={client.id} ready={services.length > 0} size="sm" /> : undefined}
        card={false}
      >
        {shownAuths.length ? <AuthorizationsTable compact authorizations={shownAuths} clientId={client.id} actions={false} today={today} /> : <Nothing title={w.noOpenAuth} text={w.noOpenAuthText(rc)} />}
      </RecordSection>

      {coming && (
        <RecordSection
          id="coming"
          title={w.comingVisits}
          all={seeAll(coming.total, "coming-visits")}
          action={bookable ? <Link href={addVisitHref({ client: client.id })} className={EDIT_LINK}>{w.bookVisit}</Link> : undefined}
          card={false}
        >
          {coming.items.length ? <ComingVisitsTable short visits={coming.items.slice(0, SHORT_ROWS)} /> : <Nothing icon={<CalendarDays aria-hidden />} title={w.noComing} text={w.noComingText} />}
        </RecordSection>
      )}

      {can.see.visits && <RecentLogs scope={scope} allHref={`${base}/service-logs`} />}
      {can.see.notes && <RecentNotes scope={scope} allHref={`${base}/notes`} />}

      {goals && (
        <RecordSection id="goals" title={g.pageTitle} all={seeAll(goals.items.length, "goals")} card={false}>
          {goals.items.length ? <GoalsTable short clientId={client.id} items={goals.items.slice(0, SHORT_ROWS)} canWrite={false} /> : <Nothing icon={<Target aria-hidden />} title={g.none} text={g.noneText} />}
        </RecordSection>
      )}

      {incidents && (
        <RecordSection
          id="incidents"
          title={q.title}
          all={seeAll(incidents.counts.all, "incidents")}
          action={<Link href={`/incidents/new?client=${encodeURIComponent(client.id)}`} className={EDIT_LINK}>{q.clientAdd}</Link>}
          card={false}
        >
          {incidents.items.length ? <ClientIncidentsTable short items={incidents.items.slice(0, SHORT_ROWS)} today={today} /> : <Nothing icon={<ShieldAlert aria-hidden />} title={q.clientNone} text={q.clientNoneText} />}
        </RecordSection>
      )}
    </>
  );

  const side = (
    <>
      {/* CLIENT-09: the few lines a visit needs; the Profile tab holds the rest, and Edit opens its form page. */}
      <RecordSection
        id="details"
        title={w.details}
        action={can.clientEdit && !crisisOnly ? <Link href={`${base}/profile/edit`} className={EDIT_LINK} aria-label={t.clients.dialogs.editProfile}>{t.common.edit}</Link> : undefined}
        card={false}
      >
        <Definitions
          layout="row"
          rows={[
            [k.dob, f.date(client.dob)],
            [k.address, <HomeAddress key="a" client={client} end />],
            [k.facility, client.facility?.name ?? <Muted key="f">{t.common.none}</Muted>],
            ...(diagnoses ? [[t.clients.profile.diagnoses, diagnoses.items.map((d) => d.name).join(", ") || <Muted key="d">{t.clients.profile.none}</Muted>] as [string, React.ReactNode]] : []),
          ]}
        />
      </RecordSection>

      {!crisisOnly && plans}

      {!crisisOnly && (
        <RecordSection
          id="team"
          title={w.careTeam}
          all={seeAll(people.length, "team", false)}
          action={can.clientEdit ? <Link href={`${base}/team`} className={EDIT_LINK}>{w.change}</Link> : undefined}
        >
          <List>
            {people.slice(0, SHORT_ROWS).map((x) => (
              <ListRow key={x.id} className="items-center gap-3">
                <PersonAvatar name={x.name ?? "?"} photoId={null} size="sm" label={false} className="flex-none" />
                <span className="flex min-w-0 flex-col">
                  <span className={x.name ? "font-semibold" : "text-secondary"}>{x.name ?? w.noBcba}</span>
                  <span className="text-sm text-secondary">{x.does}</span>
                </span>
              </ListRow>
            ))}
          </List>
        </RecordSection>
      )}

      <RecordSection
        id="contacts"
        title={w.contacts}
        all={seeAll(contacts.items.length, "contacts", can.clientEdit ? false : true)}
        action={can.clientEdit ? <Link href={contacts.items.length ? `${base}/contacts` : `${base}/contacts/new`} className={EDIT_LINK}>{contacts.items.length ? t.common.edit : w.add}</Link> : undefined}
      >
        {contacts.items.length ? (
          <List>
            {contacts.items.slice(0, SHORT_ROWS).map((c) => (
              <ListRow key={c.id} className="items-center gap-3">
                <PersonAvatar name={c.name} photoId={null} size="sm" label={false} className="flex-none" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-sm text-secondary">
                    {[terms.contactRelationship[c.relationship], terms.language[c.language]].join(" · ")}
                  </span>
                </span>
                {c.phone && c.contactBy.includes("call") && (
                  <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="btn btn-square max-sm:min-h-11 max-sm:min-w-11" aria-label={w.call(c.name)} title={w.call(c.name)}>
                    <Phone aria-hidden />
                  </a>
                )}
              </ListRow>
            ))}
          </List>
        ) : (
          <CardBody>
            <p className="text-secondary">{can.clientEdit ? w.noContactsAdd : w.noContacts}</p>
          </CardBody>
        )}
      </RecordSection>

      <RecordSection id="coordinator" title={w.coordinator} action={can.clientEdit ? <CoordinatorDialog client={client} /> : undefined} card={false}>
        <Definitions layout="row" rows={await coordinatorRows(client)} />
      </RecordSection>

      <RecordSection id="card" title={w.card} action={overview.card ? <Link href={`${base}/visit-code`} className={EDIT_LINK}>{w.print}</Link> : undefined} card={false}>
        <Definitions
          layout="row"
          rows={[
            ...(overview.card
              ? ([
                  [w.code, <span key="c" className="font-mono">{overview.card.shortCode}</span>],
                  [w.lastScan, overview.card.lastScan ? upcoming(overview.card.lastScan, today, lang) : <Muted key="s">{w.notScanned}</Muted>],
                ] as [string, React.ReactNode][])
              : [[w.code, <Muted key="c">{client.status === "discharged" ? w.cardOff : w.noCard}</Muted>] as [string, React.ReactNode]]),
            // D-113: the card for police and emergency crews is made from a crisis plan.
            ...(client.services.includes("crisis") && client.status !== "discharged"
              ? [[w.helpCard, <Link key="h" href={`${base}/card`} className="link link-hover">{w.openHelpCard}</Link>] as [string, React.ReactNode]]
              : []),
          ]}
        />
        {!overview.card && client.status !== "discharged" && can.clientEdit && <IssueCardButton clientId={client.id} />}
      </RecordSection>

      {!crisisOnly && hours && (
        <RecordSection
          id="hours"
          title={hoursWords(lang).client.title}
          action={can.clientEdit ? <WeekHoursDialog who="client" windows={hours.windows} zone={hours.zone} action={saveClientHours.bind(null, client.id)} /> : undefined}
          card={false}
        >
          <ClientHours hours={hours} />
        </RecordSection>
      )}
    </>
  );

  return (
    <div className="flex flex-col gap-page">
      {crisisOnly && (
        <PageNote color="info">
          <AlertContent>
            <AlertTitle>{w.crisisOnlyTitle}</AlertTitle>
            <AlertDescription>{w.crisisOnlyText}</AlertDescription>
          </AlertContent>
        </PageNote>
      )}
      {/* The visit code page prints the crisis line, but on-call staff only see crisis-service clients (packages/db/src/tenant.ts). */}
      {overview.card && client.status !== "discharged" && !client.services.includes("crisis") && !crisisOnly && (
        <PageNote color="warning">
          <AlertContent>
            <AlertTitle>{w.offLineTitle(client.firstName)}</AlertTitle>
            <AlertDescription>{w.offLineText(terms.serviceLong.crisis)}</AlertDescription>
          </AlertContent>
        </PageNote>
      )}
      {can.authorizations && <RenewalAlert client={client} pace={overview.pace} today={today} />}

      <RecordColumns main={main} side={side} />
    </div>
  );
}

/** The home address, with a warning when it has no map point: a check-in at home can't check the location (VISIT-03). end: at the row's end, beside its label. */
export async function HomeAddress({ client, end = false }: { client: ClientDetail; end?: boolean }) {
  const { t } = await getWords();
  if (!client.addressLine && !client.city) return <Muted>{t.clients.field.notSet}</Muted>;
  return (
    <span className={`flex flex-col gap-1 ${end ? "items-end text-end" : "items-start"}`}>
      <span>
        {client.addressLine}
        {client.addressLine && <br />}
        {[client.city, client.zip].filter(Boolean).join(", CA ")}
      </span>
      {!client.mapped && <StateLabel text={t.clients.record.notOnMap} tone="warning" />}
    </span>
  );
}

/** The Service Coordinator's name, email and phone: on Overview and on the Profile tab. */
export async function coordinatorRows(client: ClientDetail): Promise<[string, React.ReactNode][]> {
  const k = (await getWords()).t.clients.field;
  const unset = <Muted>{k.notSet}</Muted>;
  return [
    [k.name, client.coordinatorName ?? unset],
    [k.email, client.coordinatorEmail ? <a href={`mailto:${client.coordinatorEmail}`} className="link link-primary break-all">{client.coordinatorEmail}</a> : unset],
    [
      k.phone,
      client.coordinatorPhone ? (
        <a href={`tel:${client.coordinatorPhone.replace(/[^\d+]/g, "")}`} className="link link-primary whitespace-nowrap">{client.coordinatorPhone}</a>
      ) : (
        unset
      ),
    ],
  ];
}

/** SCHED-04: each day's times, the ones to avoid marked, label above value as the aside's other lists. */
async function ClientHours({ hours }: { hours: ClientAvailability }) {
  const { lang, terms, f } = await getWords();
  const w = hoursWords(lang).client;
  const rows = clientWeekLines(hours.windows, (from, to) => f.clockRange(from, to), w).map((l) => [terms.weekday[l.weekday], l.times] as [string, React.ReactNode]);
  if (!rows.length) {
    return (
      <Card>
        <CardBody>
          <Muted>{w.none}</Muted>
        </CardBody>
      </Card>
    );
  }
  return <Definitions layout="row" rows={rows} />;
}
