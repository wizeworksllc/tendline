import Link from "next/link";
import {
  Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState, List, ListRow,
} from "@wizeworks/silicaui-react";
import type { Authorization, ClientContacts, ClientDetail, ClientOverview, ClientTeam, VendorService } from "@tendline/contracts";
import { CalendarDays, FileText } from "@tendline/ui/icons";
import { Definitions, Muted } from "@/components/definitions";
import { StateLabel } from "@/components/state-label";
import { daysUntil } from "@/lib/format";
import { planState, planWhen } from "@/lib/plans";
import type { Rights } from "@/lib/rights";
import { upcoming } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { AuthorizationsTable } from "./[id]/authorizations-table";
import { ClientVisitsTable } from "./[id]/visits-table";
import { AddAuthorizationDialog, CoordinatorDialog, EditProfileDialog, RemovePlaceDialog, type CenterOption } from "./dialogs";
import { IssueCardButton } from "./card-dialogs";

/** Days before an authorization ends when the office is told to ask for a renewal. */
const RENEW_WITHIN_DAYS = 30;
/** A section heading's link: a full 44 px tap target on a phone, a quiet line beside the heading from 640 px. */
const SECTION_LINK = "link link-hover inline-flex min-h-11 items-center text-sm sm:min-h-0";

/**
 * AUTH-06: say when the authorization that ends first needs a renewal: it
 * ends soon, or at the current pace its units run out before it ends.
 */
function renewalNote(a: Authorization, pace: ClientOverview["pace"], today: string, w: StaffWords["clients"]["record"], f: StaffFormat): string | null {
  if (a.status !== "active") return null;
  const days = daysUntil(a.endDate, today);
  const left = Math.max(0, a.unitsAuthorized - a.unitsUsed);
  const perWeek = pace?.authorizationId === a.id ? pace.unitsPerWeek : 0;
  const weeksLeft = perWeek > 0 ? left / perWeek : Infinity;
  const runsOut = weeksLeft * 7 < days;
  if (days > RENEW_WITHIN_DAYS && !runsOut) return null;
  const say = runsOut && days > RENEW_WITHIN_DAYS ? w.runsOut : w.endsSoon;
  return say(a.number, f.dateShort(a.endDate), f.units(left, a.service.unit), left === 1, perWeek > 0 ? f.units(perWeek, a.service.unit) : null);
}

/** AUTH-06: whether an authorization needs a renewal request now: it ends within 30 days, or runs out first at the current pace. */
export async function needsRenewal(a: Authorization, pace: ClientOverview["pace"], today: string): Promise<boolean> {
  const { t, f } = await getWords();
  return renewalNote(a, pace, today, t.clients.record, f) !== null;
}

/** AUTH-06: the renewal warning, on Overview and on the Authorizations tab. Its link opens the renewal request panel. */
export async function RenewalAlert({ client, pace, today }: { client: ClientDetail; pace: ClientOverview["pace"]; today: string }) {
  const { t, f } = await getWords();
  const first = client.authorizations.find((a) => a.status !== "ended");
  const note = first ? renewalNote(first, pace, today, t.clients.record, f) : null;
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          {!crisisOnly && (
          <section aria-labelledby="auths" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="auths">{w.authorizations}</h2>
              <div className="flex items-baseline gap-4">
                {ended > 0 && <Link href={`${base}/authorizations`} className={SECTION_LINK}>{w.ended(ended)}</Link>}
                {client.status !== "discharged" && can.authorizations && (
                  <AddAuthorizationDialog
                    client={client}
                    services={services.map((s) => ({
                      id: s.id,
                      label: t.clients.dialogs.serviceOption(s.name, `${s.serviceCode}${s.subCode ? `-${s.subCode}` : ""}`, terms.unit[s.unit]),
                      unit: s.unit,
                    }))}
                  />
                )}
              </div>
            </div>
            {open.length ? (
              <div className="@container">
                <AuthorizationsTable authorizations={open} clientId={client.id} actions={client.status !== "discharged" && can.authorizations} today={today} />
              </div>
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
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="recent">{w.recentVisits}</h2>
              {client.counts.visits > 0 && <Link href={`${base}/visits`} className={SECTION_LINK}>{w.allVisits(client.counts.visits)}</Link>}
            </div>
            {client.nextVisit && (
              <p className="text-secondary">
                {w.nextVisit} <Link href={`/visits/${client.nextVisit.id}`} className="link link-hover">{upcoming(client.nextVisit.start, today, lang)}</Link>
              </p>
            )}
            {overview.recentVisits.length ? (
              <div className="@container">
                <ClientVisitsTable visits={overview.recentVisits} today={today} compact />
              </div>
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
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="plans">{w.plans}</h2>
              {client.counts.plans > 0 && <Link href={`${base}/plans`} className={SECTION_LINK}>{w.everyVersion}</Link>}
            </div>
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
        </div>

        {/* Beside the record from 1024 px; under it, two across, on a tablet. */}
        <aside className="grid min-w-0 grid-cols-1 items-start gap-6 md:grid-cols-2 lg:grid-cols-1" aria-label={w.aside}>
          <section aria-labelledby="card" className="flex flex-col gap-3">
            <div className="flex min-h-9 items-end justify-between gap-3">
              <h2 id="card">{w.card}</h2>
              {overview.card && <Link href={`${base}/card`} className={SECTION_LINK}>{w.printOrReplace}</Link>}
            </div>
            <Definitions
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
            <div className="flex min-h-9 items-end justify-between gap-3">
              <h2 id="team">{w.careTeam}</h2>
              {can.clientEdit && !crisisOnly && <Link href={`${base}/team`} className={SECTION_LINK}>{w.change}</Link>}
            </div>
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

          <section aria-labelledby="contacts" className="flex flex-col gap-3">
            <div className="flex min-h-9 items-end justify-between gap-3">
              <h2 id="contacts">{w.contacts}</h2>
              {(contacts.items.length > 0 || can.clientEdit) && (
                <Link href={`${base}/contacts`} className={SECTION_LINK}>{contacts.items.length ? w.allContacts : w.add}</Link>
              )}
            </div>
            <Card>
              {contacts.items.length ? (
                <List>
                  {contacts.items.slice(0, 3).map((c) => (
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
            <div className="flex min-h-9 items-end justify-between gap-3">
              <h2 id="coordinator">{w.coordinator}</h2>
              {can.clientEdit && <CoordinatorDialog client={client} />}
            </div>
            <Definitions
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

          <section aria-labelledby="profile" className="flex flex-col gap-3">
            <div className="flex min-h-9 items-end justify-between gap-3">
              <h2 id="profile">{w.profile}</h2>
              {can.clientEdit && <EditProfileDialog client={client} centers={centers} facilities={facilities} />}
            </div>
            <Definitions
              rows={[
                [k.dob, f.date(client.dob)],
                [k.language, terms.language[client.language]],
                [
                  k.address,
                  client.addressLine || client.city ? (
                    <span key="a" className="flex flex-col items-end gap-1">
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
                    <ul key="p" className="flex flex-col items-end gap-2">
                      {client.places.map((p) => (
                        <li key={p.id} className="flex flex-col items-end gap-1">
                          <span>{p.name}</span>
                          <span className="text-xs text-secondary">{w.placeSaved(f.shortDay(p.savedOn), p.savedBy)}</span>
                          {can.clientEdit && <RemovePlaceDialog clientId={client.id} place={p} />}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <Muted key="p">{w.noPlaces}</Muted>
                  ),
                ],
                [k.regionalCenter, client.regionalCenter.name],
              ]}
            />
            {/* PLAT-03: who opened or changed this record. */}
            <Link href={`/settings/audit-log?client=${client.id}&days=90`} className={SECTION_LINK}>{w.whoOpened}</Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
