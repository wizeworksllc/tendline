import Link from "next/link";
import {
  Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState, List, ListRow,
} from "@wizeworks/silicaui-react";
import type { Authorization, ClientContacts, ClientDetail, ClientOverview, ClientTeam, VendorService } from "@tendline/contracts";
import { CalendarDays, FileText } from "@tendline/ui/icons";
import { Definitions, Muted } from "@/components/definitions";
import { StateLabel } from "@/components/state-label";
import { daysUntil, formatDay, formatShortDay } from "@/lib/format";
import { planState, planWhen } from "@/lib/plans";
import type { Rights } from "@/lib/rights";
import { upcoming, unitsText } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { words } from "@/lib/words";
import { AuthorizationsTable } from "./[id]/authorizations-table";
import { ClientVisitsTable } from "./[id]/visits-table";
import { AddAuthorizationDialog, CoordinatorDialog, EditProfileDialog, RenewalButton, type CenterOption } from "./dialogs";
import { IssueCardButton } from "./card-dialogs";

/** Days before an authorization ends when the office is told to ask for a renewal. */
const RENEW_WITHIN_DAYS = 30;

/**
 * AUTH-06: say when the authorization that ends first needs a renewal: it
 * ends soon, or at the current pace its units run out before it ends.
 */
function renewalNote(a: Authorization, pace: ClientOverview["pace"], today: string): string | null {
  if (a.status !== "active") return null;
  const days = daysUntil(a.endDate, today);
  const left = Math.max(0, a.unitsAuthorized - a.unitsUsed);
  const perWeek = pace?.authorizationId === a.id ? pace.unitsPerWeek : 0;
  const weeksLeft = perWeek > 0 ? left / perWeek : Infinity;
  const runsOut = weeksLeft * 7 < days;
  if (days > RENEW_WITHIN_DAYS && !runsOut) return null;
  const leftText = `${unitsText(left, a.service.unit)} left`;
  const paceText = perWeek > 0 ? ` at the current pace of about ${unitsText(perWeek, a.service.unit)} a week` : "";
  return runsOut && days > RENEW_WITHIN_DAYS
    ? `Authorization ${a.number} ends ${formatShortDay(a.endDate)}, but its units run out first: ${leftText}${paceText}.`
    : `Authorization ${a.number} ends ${formatShortDay(a.endDate)}. ${leftText.charAt(0).toUpperCase()}${leftText.slice(1)}${paceText}.`;
}

/** AUTH-06: the renewal warning, on Overview and on the Authorizations tab. */
export function RenewalAlert({ client, pace, today }: { client: ClientDetail; pace: ClientOverview["pace"]; today: string }) {
  const first = client.authorizations.find((a) => a.status !== "ended");
  const note = first ? renewalNote(first, pace, today) : null;
  if (!note || !first) return null;
  return (
    <Alert color="warning" variant="soft" className="max-sm:flex-col max-sm:items-start">
      <AlertContent>
        <AlertTitle>Time to ask for a renewal</AlertTitle>
        <AlertDescription>{note}</AlertDescription>
      </AlertContent>
      <AlertActions>
        <RenewalButton clientId={client.id} authId={first.id} />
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
  const { lang } = await getWords();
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
            <AlertTitle>You see this client from the crisis line</AlertTitle>
            <AlertDescription>Their plans, crisis calls and contacts are here while you are on call. Visits, authorizations and documents stay with their team.</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {can.authorizations && <RenewalAlert client={client} pace={overview.pace} today={today} />}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          {!crisisOnly && (
          <section aria-labelledby="auths" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="auths">Authorizations</h2>
              <div className="flex items-baseline gap-4">
                {ended > 0 && <Link href={`${base}/authorizations`} className="link link-hover text-sm">{ended} ended</Link>}
                {client.status !== "discharged" && can.authorizations && (
                  <AddAuthorizationDialog
                    client={client}
                    services={services.map((s) => ({
                      id: s.id,
                      label: `${s.name} (${s.serviceCode}${s.subCode ? `-${s.subCode}` : ""}, per ${words.unit[s.unit].toLowerCase()})`,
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
                  <EmptyState size="sm" title="No open authorization" description={`Visits can't be billed until ${rc} authorizes a service.`} />
                </CardBody>
              </Card>
            )}
          </section>
          )}

          {!crisisOnly && (
          <section aria-labelledby="recent" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="recent">Recent visits</h2>
              {client.counts.visits > 0 && <Link href={`${base}/visits`} className="link link-hover text-sm">All {client.counts.visits} visits</Link>}
            </div>
            {client.nextVisit && (
              <p className="text-secondary">
                Next visit: <Link href={`/visits/${client.nextVisit.id}`} className="link link-hover">{upcoming(client.nextVisit.start, today, lang)}</Link>
              </p>
            )}
            {overview.recentVisits.length ? (
              <div className="@container">
                <ClientVisitsTable visits={overview.recentVisits} today={today} compact />
              </div>
            ) : (
              <Card>
                <CardBody>
                  <EmptyState size="sm" icon={<CalendarDays aria-hidden />} title="No visits yet" description="Visits show here once their start time has passed." />
                </CardBody>
              </Card>
            )}
          </section>
          )}

          <section aria-labelledby="plans" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="plans">Plans</h2>
              {client.counts.plans > 0 && <Link href={`${base}/plans`} className="link link-hover text-sm">Every version</Link>}
            </div>
            <Card>
              {overview.plans.length ? (
                <List>
                  {overview.plans.map((p) => (
                    <ListRow key={p.id} className="flex-wrap items-center justify-between gap-x-4 gap-y-1">
                      <span className="flex min-w-0 flex-col">
                        <Link href={`/plans/${p.id}`} className="link link-hover font-semibold">{p.title}</Link>
                        <span className="text-sm text-secondary">Version {p.version} · {planWhen(p, today, lang)}</span>
                      </span>
                      <StateLabel {...planState(p, today, lang)} />
                    </ListRow>
                  ))}
                </List>
              ) : (
                <CardBody>
                  <EmptyState size="sm" icon={<FileText aria-hidden />} title="No plans yet" description={can.plans ? "Start one from the Plans tab." : "Plans show here once the BCBA starts one."} />
                </CardBody>
              )}
            </Card>
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-6" aria-label="Card, people and profile">
          <section aria-labelledby="card" className="flex flex-col gap-3">
            <div className="flex min-h-9 items-end justify-between gap-3">
              <h2 id="card">Card</h2>
              {overview.card && <Link href={`${base}/card`} className="link link-hover text-sm">Print or replace</Link>}
            </div>
            <Definitions
              rows={
                overview.card
                  ? [
                      ["Code", <span key="c" className="font-mono">{overview.card.shortCode}</span>],
                      ["Active since", formatDay(overview.card.since)],
                      ["Last scan", overview.card.lastScan ? upcoming(overview.card.lastScan, today, lang) : <Muted key="s">Not scanned yet</Muted>],
                    ]
                  : [["Code", <Muted key="c">{client.status === "discharged" ? "Turned off at discharge." : "No card issued. Consultants check in by hand."}</Muted>]]
              }
            />
            {!overview.card && client.status !== "discharged" && can.clientEdit && <IssueCardButton clientId={client.id} />}
          </section>

          {!crisisOnly && (
          <section aria-labelledby="team" className="flex flex-col gap-3">
            <div className="flex min-h-9 items-end justify-between gap-3">
              <h2 id="team">Care team</h2>
              {can.clientEdit && !crisisOnly && <Link href={`${base}/team`} className="link link-hover text-sm">Change</Link>}
            </div>
            <Card>
              <List>
                <ListRow className="flex-col items-start gap-0">
                  <span className="font-semibold">{team.bcba?.name ?? "No BCBA yet"}</span>
                  <span className="text-sm text-secondary">BCBA supervisor</span>
                </ListRow>
                {team.members
                  .filter((m) => m.endedOn === null)
                  .map((m) => (
                    <ListRow key={m.id} className="flex-col items-start gap-0">
                      <span className="font-semibold">{m.staff.name}</span>
                      <span className="text-sm text-secondary">{words.caseRole[m.role]}{m.note && ` · ${m.note}`}</span>
                    </ListRow>
                  ))}
              </List>
            </Card>
          </section>
          )}

          <section aria-labelledby="contacts" className="flex flex-col gap-3">
            <div className="flex min-h-9 items-end justify-between gap-3">
              <h2 id="contacts">Contacts</h2>
              {(contacts.items.length > 0 || can.clientEdit) && (
                <Link href={`${base}/contacts`} className="link link-hover text-sm">{contacts.items.length ? "All contacts" : "Add"}</Link>
              )}
            </div>
            <Card>
              {contacts.items.length ? (
                <List>
                  {contacts.items.slice(0, 3).map((k) => (
                    <ListRow key={k.id} className="flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="flex min-w-0 flex-col">
                        <span className="font-semibold">{k.name}</span>
                        <span className="text-sm text-secondary">
                          {[words.contactRelationship[k.relationship], words.language[k.language]].join(" · ")}
                        </span>
                      </span>
                      {k.phone && k.contactBy.includes("call") && (
                        <a href={`tel:${k.phone.replace(/[^\d+]/g, "")}`} className="btn btn-sm">Call</a>
                      )}
                    </ListRow>
                  ))}
                </List>
              ) : (
                <CardBody>
                  <p className="text-secondary">{can.clientEdit ? "No contacts yet. Add the guardian or parent first: they sign plans and consents." : "No contacts yet."}</p>
                </CardBody>
              )}
            </Card>
          </section>

          <section aria-labelledby="coordinator" className="flex flex-col gap-3">
            <div className="flex min-h-9 items-end justify-between gap-3">
              <h2 id="coordinator">Service Coordinator</h2>
              {can.clientEdit && <CoordinatorDialog client={client} />}
            </div>
            <Definitions
              rows={[
                ["Name", client.coordinatorName ?? <Muted key="n">Not set</Muted>],
                [
                  "Email",
                  client.coordinatorEmail ? (
                    <a key="e" href={`mailto:${client.coordinatorEmail}`} className="link link-primary break-all">{client.coordinatorEmail}</a>
                  ) : (
                    <Muted key="e">Not set</Muted>
                  ),
                ],
                [
                  "Phone",
                  client.coordinatorPhone ? (
                    <a key="p" href={`tel:${client.coordinatorPhone.replace(/[^\d+]/g, "")}`} className="link link-primary whitespace-nowrap">
                      {client.coordinatorPhone}
                    </a>
                  ) : (
                    <Muted key="p">Not set</Muted>
                  ),
                ],
              ]}
            />
          </section>

          <section aria-labelledby="profile" className="flex flex-col gap-3">
            <div className="flex min-h-9 items-end justify-between gap-3">
              <h2 id="profile">Profile</h2>
              {can.clientEdit && <EditProfileDialog client={client} centers={centers} facilities={facilities} />}
            </div>
            <Definitions
              rows={[
                ["Date of birth", formatDay(client.dob)],
                ["Language", words.language[client.language]],
                [
                  "Address",
                  client.addressLine || client.city ? (
                    <span key="a" className="flex flex-col items-end gap-1">
                      <span>
                        {client.addressLine}
                        {client.addressLine && <br />}
                        {[client.city, client.zip].filter(Boolean).join(", CA ")}
                      </span>
                      {/* VISIT-03: with no map point, a check-in at home can't check the location. */}
                      {!client.mapped && <StateLabel text="Not found on the map" tone="warning" />}
                    </span>
                  ) : (
                    <Muted key="a">Not set</Muted>
                  ),
                ],
                ["Facility", client.facility ? <span key="f">{client.facility.name}</span> : <Muted key="f">None</Muted>],
                ["Regional Center", client.regionalCenter.name],
              ]}
            />
            {/* PLAT-03: who opened or changed this record. */}
            <Link href={`/settings/audit-log?client=${client.id}&days=90`} className="link link-hover text-sm">Who opened this record</Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
