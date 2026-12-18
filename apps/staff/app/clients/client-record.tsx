import Link from "next/link";
import {
  Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState, Heading, List, ListRow,
} from "@wizeworks/silicaui-react";
import { CLIENT_AVAILABILITY_KINDS, WEEKDAYS, type Authorization, type ClientAvailability, type ClientContacts, type ClientDetail, type ClientOverview, type ClientTeam, type VendorService } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { WeekHoursDialog } from "@/components/week-hours";
import { saveClientHours } from "./actions";
import { CalendarDays, FileText } from "@tendline/ui/icons";
import { Definitions, EmptyWithHint, Muted } from "@/components/definitions";
import { StateLabel } from "@/components/state-label";
import { planState, planWhen } from "@/lib/plans";
import type { Rights } from "@/lib/rights";
import { upcoming } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { renewalNote } from "@/lib/renewal";
import { AuthorizationsTable } from "./[id]/authorizations-table";
import { ClientVisitsTable } from "./[id]/visits-table";
import { AddAuthorizationDialog, CoordinatorDialog, EditProfileDialog, RemovePlaceDialog, type CenterOption } from "./dialogs";
import { IssueCardButton } from "./card-dialogs";

/**
 * layout.md, Section headers: a heading's link that goes somewhere ("All 21 visits", "Every version") is a text link,
 * a full 44 px tap target on a phone. One that changes something or opens a dialog ("Edit", "Change", "Print or
 * replace") is the small default button, even when it is a link to the page that does it.
 */
const SECTION_LINK = "link link-hover inline-flex min-h-11 items-center text-sm sm:min-h-0";
const SECTION_ACTION = "btn btn-sm max-sm:min-h-11";
/** Rows Overview shows of a list before "All N" (D-62: a page that is not a list shows about three). */
const SHOWN = 3;

/**
 * CLIENT-01: a section's heading row. The heading is the Today panels' size
 * (D-63), so a record's sections read as panels, not page titles; the
 * section's own link or button sits on the same line.
 */
function SectionHead({ id, title, children }: { id: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <Heading level={2} size={5} id={id}>
        {title}
      </Heading>
      {children && <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">{children}</div>}
    </div>
  );
}

/** AUTH-06: whether an authorization needs a renewal request now: it ends within 30 days, or runs out first at the current pace. */
export async function needsRenewal(a: Authorization, pace: ClientOverview["pace"], today: string): Promise<boolean> {
  const { lang } = await getWords();
  return renewalNote(a, pace, today, lang) !== null;
}

/** AUTH-06: the renewal warning, on Overview and on the Authorizations tab. Its link opens the renewal request panel. */
export async function RenewalAlert({ client, pace, today }: { client: ClientDetail; pace: ClientOverview["pace"]; today: string }) {
  const { lang, t } = await getWords();
  const first = client.authorizations.find((a) => a.status !== "ended");
  const note = first ? renewalNote(first, pace, today, lang) : null;
  if (!note || !first) return null;
  return (
    <Alert color="warning" variant="soft" className="max-sm:flex-col max-sm:items-start">
      <AlertContent>
        <AlertTitle>{t.clients.record.renewalTitle}</AlertTitle>
        <AlertDescription>{note}</AlertDescription>
      </AlertContent>
      <AlertActions>
        <Link href={`/clients/${client.id}/authorizations#renewal-${first.id}`} className="btn btn-sm">
          {first.renewalRequests.length ? t.clients.renewal.open : t.clients.renewal.write}
        </Link>
      </AlertActions>
    </Alert>
  );
}

/** CLIENT-01: the record's first tab. What decides billing and safety first: authorizations, visits, plans. */
export async function ClientRecord({
  client,
  overview,
  today,
  team,
  contacts,
  services,
  centers,
  facilities,
  can,
  hours,
}: {
  client: ClientDetail;
  overview: ClientOverview;
  today: string;
  team: ClientTeam;
  contacts: ClientContacts;
  services: VendorService[];
  centers: CenterOption[];
  facilities: { id: string; name: string }[];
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
  const base = `/clients/${client.id}`;

  return (
    <div className="flex flex-col gap-6">
      {crisisOnly && (
        <Alert color="info" variant="soft">
          <AlertContent>
            <AlertTitle>{w.crisisOnlyTitle}</AlertTitle>
            <AlertDescription>{w.crisisOnlyText}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {/* The card prints the crisis line, but on-call staff only see crisis-service clients (packages/db/src/tenant.ts). */}
      {overview.card && client.status !== "discharged" && !client.services.includes("crisis") && !crisisOnly && (
        <Alert color="warning" variant="soft">
          <AlertContent>
            <AlertTitle>{w.offLineTitle(client.firstName)}</AlertTitle>
            <AlertDescription>{w.offLineText(terms.serviceLong.crisis)}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {can.authorizations && <RenewalAlert client={client} pace={overview.pace} today={today} />}

      {/*
        CLIENT-01: two columns that end close together (D-63's lesson on Today).
        The wide column holds what decides billing and care, then the profile;
        the narrow one holds the card and the people. Under 1024 px the narrow
        column's panels sit two across, under the wide column.
      */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          {!crisisOnly && (
            <section aria-labelledby="auths" className="flex flex-col gap-3">
              <SectionHead id="auths" title={w.authorizations}>
                {ended > 0 && <Link href={`${base}/authorizations`} className={SECTION_LINK}>{w.ended(ended)}</Link>}
                {client.status !== "discharged" && can.authorizations && (
                  <AddAuthorizationDialog
                    size="sm"
                    client={client}
                    services={services.map((s) => ({
                      id: s.id,
                      label: t.clients.dialogs.serviceOption(s.name, `${s.serviceCode}${s.subCode ? `-${s.subCode}` : ""}`, terms.unit[s.unit]),
                      unit: s.unit,
                    }))}
                  />
                )}
              </SectionHead>
              {open.length ? (
                <AuthorizationsTable compact authorizations={open} clientId={client.id} actions={false} today={today} />
              ) : (
                <Card>
                  <CardBody>
                    <EmptyState size="sm" title={w.noOpenAuth} description={w.noOpenAuthText(rc)} />
                  </CardBody>
                </Card>
              )}
            </section>
          )}

          {!crisisOnly && (
            <section aria-labelledby="recent" className="flex flex-col gap-3">
              <SectionHead id="recent" title={w.recentVisits}>
                {client.counts.visits > 0 && <Link href={`${base}/visits`} className={SECTION_LINK}>{w.allVisits(client.counts.visits)}</Link>}
              </SectionHead>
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
            </section>
          )}

          <section aria-labelledby="plans" className="flex flex-col gap-3">
            <SectionHead id="plans" title={w.plans}>
              {client.counts.plans > 0 && <Link href={`${base}/plans`} className={SECTION_LINK}>{w.everyVersion}</Link>}
            </SectionHead>
            <Card>
              {overview.plans.length ? (
                <List>
                  {overview.plans.map((p) => (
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
            </Card>
          </section>

          <section aria-labelledby="profile" className="flex flex-col gap-3">
            <SectionHead id="profile" title={w.profile}>
              {/* PLAT-03: who opened or changed this record, beside the record's own details. */}
              <Link href={`/settings/audit-log?client=${client.id}&days=90`} className={SECTION_LINK}>{w.whoOpened}</Link>
              {can.clientEdit && <EditProfileDialog client={client} centers={centers} facilities={facilities} />}
            </SectionHead>
            <Definitions
              layout="stack"
              rows={[
                [k.dob, f.date(client.dob)],
                [k.language, terms.language[client.language]],
                [
                  k.address,
                  client.addressLine || client.city ? (
                    <span key="a" className="flex flex-col items-start gap-1">
                      <span>
                        {client.addressLine}
                        {client.addressLine && <br />}
                        {[client.city, client.zip].filter(Boolean).join(", CA ")}
                      </span>
                      {/* VISIT-03: with no map point, a check-in at home can't check the location. */}
                      {!client.mapped && <StateLabel text={w.notOnMap} tone="warning" />}
                    </span>
                  ) : (
                    <Muted key="a">{k.notSet}</Muted>
                  ),
                ],
                [k.facility, client.facility ? <span key="f">{client.facility.name}</span> : <Muted key="f">{t.common.none}</Muted>],
                [
                  w.places,
                  client.places.length ? (
                    <ul key="p" className="flex flex-col items-start gap-2">
                      {client.places.map((p) => (
                        <li key={p.id} className="flex flex-col items-start gap-1">
                          <span>{p.name}</span>
                          <span className="text-xs text-secondary">{w.placeSaved(f.shortDay(p.savedOn), p.savedBy)}</span>
                          {can.clientEdit && <RemovePlaceDialog clientId={client.id} place={p} />}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyWithHint key="p" value={t.common.none} hint={w.placesHint} />
                  ),
                ],
                [k.regionalCenter, client.regionalCenter.name],
              ]}
            />
          </section>
        </div>

        <aside className="grid min-w-0 grid-cols-1 items-start gap-6 md:grid-cols-2 lg:grid-cols-1" aria-label={w.aside}>
          <section aria-labelledby="card" className="flex flex-col gap-3">
            <SectionHead id="card" title={w.card}>
              {overview.card && <Link href={`${base}/card`} className={SECTION_ACTION}>{w.printOrReplace}</Link>}
            </SectionHead>
            <Definitions
              layout="stack"
              rows={
                overview.card
                  ? [
                      [w.code, <span key="c" className="font-mono">{overview.card.shortCode}</span>],
                      [w.activeSince, f.date(overview.card.since)],
                      [w.lastScan, overview.card.lastScan ? upcoming(overview.card.lastScan, today, lang) : <Muted key="s">{w.notScanned}</Muted>],
                    ]
                  : [[w.code, <Muted key="c">{client.status === "discharged" ? w.cardOff : w.noCard}</Muted>]]
              }
            />
            {!overview.card && client.status !== "discharged" && can.clientEdit && <IssueCardButton clientId={client.id} />}
          </section>

          {!crisisOnly && (
            <section aria-labelledby="team" className="flex flex-col gap-3">
              <SectionHead id="team" title={w.careTeam}>
                {can.clientEdit && <Link href={`${base}/team`} className={SECTION_ACTION}>{w.change}</Link>}
              </SectionHead>
              <Card>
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
              </Card>
            </section>
          )}

          {!crisisOnly && hours && (
            <section aria-labelledby="hours" className="flex flex-col gap-3">
              <SectionHead id="hours" title={hoursWords(lang).client.title}>
                {can.clientEdit && <WeekHoursDialog who="client" windows={hours.windows} zone={hours.zone} action={saveClientHours.bind(null, client.id)} />}
              </SectionHead>
              <ClientHours hours={hours} />
            </section>
          )}

          <section aria-labelledby="contacts" className="flex flex-col gap-3">
            <SectionHead id="contacts" title={w.contacts}>
              {(contacts.items.length > 0 || can.clientEdit) && (
                <Link href={`${base}/contacts`} className={contacts.items.length ? SECTION_LINK : SECTION_ACTION}>{contacts.items.length ? w.allContacts : w.add}</Link>
              )}
            </SectionHead>
            <Card>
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
            </Card>
          </section>

          <section aria-labelledby="coordinator" className="flex flex-col gap-3">
            <SectionHead id="coordinator" title={w.coordinator}>
              {can.clientEdit && <CoordinatorDialog client={client} />}
            </SectionHead>
            <Definitions
              layout="stack"
              rows={[
                [k.name, client.coordinatorName ?? <Muted key="n">{k.notSet}</Muted>],
                [
                  k.email,
                  client.coordinatorEmail ? (
                    <a key="e" href={`mailto:${client.coordinatorEmail}`} className="link link-primary break-all">{client.coordinatorEmail}</a>
                  ) : (
                    <Muted key="e">{k.notSet}</Muted>
                  ),
                ],
                [
                  k.phone,
                  client.coordinatorPhone ? (
                    <a key="p" href={`tel:${client.coordinatorPhone.replace(/[^\d+]/g, "")}`} className="link link-primary whitespace-nowrap">
                      {client.coordinatorPhone}
                    </a>
                  ) : (
                    <Muted key="p">{k.notSet}</Muted>
                  ),
                ],
              ]}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}

/** SCHED-04: each day's times, the ones to avoid marked, label above value as the aside's other lists. */
async function ClientHours({ hours }: { hours: ClientAvailability }) {
  const { lang, terms, f } = await getWords();
  const w = hoursWords(lang).client;
  const rows = WEEKDAYS.flatMap((d) => {
    const on = hours.windows.filter((x) => x.weekday === d);
    if (!on.length) return [];
    const parts = CLIENT_AVAILABILITY_KINDS.flatMap((kind) => {
      const of = on.filter((x) => x.kind === kind).map((x) => f.clockRange(x.starts, x.ends));
      return of.length ? [`${kind === "suits" ? w.suits : w.avoid}: ${of.join(", ")}`] : [];
    });
    return [[terms.weekday[d], parts.join(" · ")] as [string, React.ReactNode]];
  });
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
