import { PageNote } from "@tendline/ui/page-note";
import { PageAlerts } from "@tendline/ui/alerts";
import Link from "next/link";
import { AlertContent, AlertDescription, AlertTitle, Button, Card, CardBody, EmptyState, List, ListRow } from "@wizeworks/silicaui-react";
import { type Authorization, type ClientAvailability, type ClientContacts, type ClientDetail, type ClientDiagnoses, type ClientOverview, type ClientTeam, type VendorService } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { clientWeekLines } from "@tendline/ui/week-lines";
import { WeekHoursDialog } from "@/components/week-hours";
import { saveClientHours } from "./actions";
import { CalendarDays, FileText } from "@tendline/ui/icons";
import { Definitions, Muted } from "@/components/definitions";
import { StateLabel } from "@/components/state-label";
import { planState, planWhen } from "@/lib/plans";
import type { Rights } from "@/lib/rights";
import { upcoming } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { renewalNote } from "@/lib/renewal";
import { AuthorizationsTable } from "./[id]/authorizations-table";
import { ClientVisitsTable } from "./[id]/visits-table";
import { CoordinatorDialog } from "./dialogs";
import { RecordColumns, RecordSection } from "@/components/record-parts";
import { IssueCardButton } from "./card-dialogs";

/**
 * layout.md, Section headers: a heading's link that goes somewhere ("All 21 visits", "Every version") is a text link,
 * a full 44 px tap target on a phone. One that changes something or opens a dialog ("Edit", "Change", "Print or
 * replace") is the small default button, even when it is a link to the page that does it.
 */
export const SECTION_LINK = "link link-hover inline-flex min-h-11 items-center text-sm sm:min-h-0";
/** A section's one small button when it opens a page: "Edit", "Change", "Print or replace". */
export const EDIT_LINK = "btn btn-sm max-sm:min-h-11";
/** Rows Overview shows of a list before "All N" (D-62: a page that is not a list shows about three). */
const SHOWN = 3;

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

/**
 * CLIENT-01, D-131: the record's first tab. The main column holds what decides
 * billing and care (authorizations, visits, plans); the side column holds the
 * record's facts as cards, each with its one small button: details, the visit
 * code, the people and the times.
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
}) {
  const { lang, t, terms, f } = await getWords();
  const w = t.clients.record;
  const k = t.clients.field;
  const crisisOnly = client.crisisOnly;
  const rc = client.regionalCenter.shortName ?? client.regionalCenter.name;
  const open = client.authorizations.filter((a) => a.status !== "ended");
  const ended = client.authorizations.length - open.length;
  const base = `/individuals/${client.id}`;

  const main = (
    <>
      {!crisisOnly && (
        <RecordSection
          id="auths"
          title={w.authorizations}
          all={ended > 0 ? { href: `${base}/authorizations`, label: w.ended(ended) } : null}
          action={client.status !== "discharged" && can.authorizations ? <AddAuthorizationLink clientId={client.id} ready={services.length > 0} size="sm" /> : undefined}
          card={false}
        >
          {open.length ? (
            <AuthorizationsTable compact authorizations={open} clientId={client.id} actions={false} today={today} />
          ) : (
            <Card>
              <CardBody>
                <EmptyState size="sm" title={w.noOpenAuth} description={w.noOpenAuthText(rc)} />
              </CardBody>
            </Card>
          )}
        </RecordSection>
      )}

      {!crisisOnly && (
        <RecordSection
          id="recent"
          title={w.recentVisits}
          all={client.counts.visits > 0 ? { href: `${base}/service-logs`, label: w.allVisits(client.counts.visits) } : null}
          card={false}
        >
          {client.nextVisit && (
            <p className="text-sm text-secondary">
              {w.nextVisit} <Link href={`/visits/${client.nextVisit.id}`} className="link link-hover">{upcoming(client.nextVisit.start, today, lang)}</Link>
            </p>
          )}
          {overview.recentVisits.length ? (
            <ClientVisitsTable visits={overview.recentVisits.slice(0, SHOWN)} today={today} compact />
          ) : (
            <Card>
              <CardBody>
                <EmptyState size="sm" icon={<CalendarDays aria-hidden />} title={w.noVisits} description={w.noVisitsText} />
              </CardBody>
            </Card>
          )}
        </RecordSection>
      )}

      <RecordSection id="plans" title={w.plans} all={client.counts.plans > 0 ? { href: `${base}/plans`, label: w.everyVersion } : null}>
        {overview.plans.length ? (
          <List>
            {overview.plans.slice(0, SHOWN).map((p) => (
              <ListRow key={p.id} className="row-link-host flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span className="flex min-w-0 flex-col">
                  <Link href={`/plans/${p.id}`} className="link link-hover font-semibold row-link">{p.title}</Link>
                  <span className="text-sm text-secondary">{w.planLine(p.version, planWhen(p, today, lang))}</span>
                </span>
                <StateLabel {...planState(p, today, lang)} />
              </ListRow>
            ))}
          </List>
        ) : (
          <CardBody>
            <EmptyState size="sm" icon={<FileText aria-hidden />} title={w.noPlans} description={can.plans ? w.noPlansWrite : w.noPlansRead} />
          </CardBody>
        )}
      </RecordSection>
    </>
  );

  const side = (
    <>
      {/* CLIENT-09: the few lines a visit needs; the Profile tab holds the rest, and Edit opens its form page. */}
      <RecordSection
        id="details"
        title={w.details}
        all={crisisOnly ? null : { href: `${base}/profile`, label: w.fullProfile }}
        action={can.clientEdit && !crisisOnly ? <Link href={`${base}/profile/edit`} className={EDIT_LINK} aria-label={t.clients.dialogs.editProfile}>{t.common.edit}</Link> : undefined}
        card={false}
      >
        <Definitions
          layout="stack"
          rows={[
            [k.dob, f.date(client.dob)],
            [k.address, <HomeAddress key="a" client={client} />],
            [k.facility, client.facility?.name ?? <Muted key="f">{t.common.none}</Muted>],
            ...(diagnoses ? [[t.clients.profile.diagnoses, diagnoses.items.map((d) => d.name).join(", ") || <Muted key="d">{t.clients.profile.none}</Muted>] as [string, React.ReactNode]] : []),
          ]}
        />
      </RecordSection>

      <RecordSection id="card" title={w.card} action={overview.card ? <Link href={`${base}/visit-code`} className={EDIT_LINK}>{w.printOrReplace}</Link> : undefined} card={false}>
        <Definitions
          layout="stack"
          rows={[
            ...(overview.card
              ? ([
                  [w.code, <span key="c" className="font-mono">{overview.card.shortCode}</span>],
                  [w.activeSince, f.date(overview.card.since)],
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

      {!crisisOnly && (
        <RecordSection id="team" title={w.careTeam} action={can.clientEdit ? <Link href={`${base}/team`} className={EDIT_LINK}>{w.change}</Link> : undefined}>
          <List>
            <ListRow className="flex-col items-start gap-0">
              <span className="font-semibold">{team.bcba?.name ?? w.noBcba}</span>
              <span className="text-sm text-secondary">{w.bcbaSupervisor}</span>
            </ListRow>
            {team.members
              .filter((m) => m.endedOn === null)
              .map((m) => (
                <ListRow key={m.id} className="flex-col items-start gap-0">
                  <span className="font-semibold">{m.staff.name}</span>
                  <span className="text-sm text-secondary">{terms.caseRole[m.role]}{m.note && ` · ${m.note}`}</span>
                </ListRow>
              ))}
          </List>
        </RecordSection>
      )}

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

      <RecordSection
        id="contacts"
        title={w.contacts}
        all={contacts.items.length ? { href: `${base}/contacts`, label: w.allContacts } : null}
        action={!contacts.items.length && can.clientEdit ? <Link href={`${base}/contacts/new`} className={EDIT_LINK}>{w.add}</Link> : undefined}
      >
        {contacts.items.length ? (
          <List>
            {contacts.items.slice(0, SHOWN).map((c) => (
              <ListRow key={c.id} className="flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-sm text-secondary">
                    {[terms.contactRelationship[c.relationship], terms.language[c.language]].join(" · ")}
                  </span>
                </span>
                {c.phone && c.contactBy.includes("call") && (
                  <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="btn btn-sm">{w.call}</a>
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
        <Definitions layout="stack" rows={await coordinatorRows(client)} />
      </RecordSection>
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

/** The home address, with a warning when it has no map point: a check-in at home can't check the location (VISIT-03). */
export async function HomeAddress({ client }: { client: ClientDetail }) {
  const { t } = await getWords();
  if (!client.addressLine && !client.city) return <Muted>{t.clients.field.notSet}</Muted>;
  return (
    <span className="flex flex-col items-start gap-1">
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
  return <Definitions layout="stack" rows={rows} />;
}
