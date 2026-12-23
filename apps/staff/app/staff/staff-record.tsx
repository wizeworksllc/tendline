import Link from "next/link";
import { Badge, Card, CardBody, Collapse, CollapseContent, CollapseTitle, EmptyState, Heading, List, ListColGrow, ListRow, Table } from "@wizeworks/silicaui-react";
import type { Credential, CredentialType, StaffAvailability, StaffChecklists, StaffDetail, StaffDocuments } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { WeekHoursDialog } from "@/components/week-hours";
import { WeekHoursList } from "@/components/week-hours-list";
import { saveStaffHours } from "./actions";
import { Definitions, Muted } from "@/components/definitions";
import { SignInState } from "@/components/sign-in-state";
import { PersonAvatar } from "@/components/person-avatar";
import { PageCrumbs, RecordColumns, RecordHeader, RecordSection } from "@/components/record-parts";
import { InviteDialog } from "@/app/settings/users/dialogs";
import { StateLabel } from "@/components/state-label";
import { listName } from "@/lib/clients";
import { credentialState, credentialWhen, languageList, roleList } from "@/lib/staff";
import { getWords } from "@/lib/lang";
import { BOOKABLE_ROLES } from "@tendline/contracts";
import type { StaffFormat, StaffWords } from "@tendline/i18n";
import { CredentialDialog, HourTargetDialog, StaffMore } from "./dialogs";
import { ChecklistsPanel, StaffDocumentsPanel } from "./people-panels";

const days = (c: Credential | null) => c?.daysLeft ?? null;
/** Rows a side card shows before "All N" (D-131). */
const SHOWN = 3;

/**
 * STAFF-01, STAFF-02 (D-131): one person's record. The main column holds their
 * credentials first (they decide whether this person can see clients), then
 * their lists and files; the side column holds the facts about them, each card
 * with its one Edit. edit: the reader writes staff records; invite: they manage
 * sign-ins. A BCBA reading their team gets neither.
 */
export async function StaffRecord({
  person, types, edit, invite, reports, today, office, hours, allClients,
}: {
  person: StaffDetail; types: CredentialType[]; edit: boolean; invite: boolean; reports: boolean; today: string;
  /** STAFF-05, STAFF-06: the office's view of their files and lists; null for anyone else. */
  office: { documents: StaffDocuments; checklists: StaffChecklists } | null;
  /** SCHED-03: the hours they can work; null when the reader may not see them. */
  hours: StaffAvailability | null;
  /** "?all=clients": every individual in the side card, not the first three. */
  allClients: boolean;
}) {
  const { lang, t: words, terms, f } = await getWords();
  const t = words.visits.member;
  const s = words.visits.staff;
  const r = words.office.records.staff;
  const delivers = person.active && person.roles.some((r) => (BOOKABLE_ROLES as readonly string[]).includes(r));
  const replaced = person.history.filter((c) => !c.latest);
  const optional = types.filter((t) => !person.required.some((r) => r.type.id === t.id));
  const problems = person.required.filter((r) => r.state !== "current").length;
  // STAFF-01: anyone who works with clients (BCBA or a visit role) has an Individuals card, even when it is empty.
  const showClients = (person.active && (person.roles.includes("bcba") || delivers)) || person.clients.length > 0;
  const base = `/staff/${person.id}`;
  const editLink = (label: string) => (
    <Link href={`${base}/edit`} className="btn btn-sm max-sm:min-h-11" aria-label={label}>{words.common.edit}</Link>
  );
  const facts = [person.title, person.region, person.startDate && r.started(f.date(person.startDate))].filter(Boolean).join(" · ");

  return (
    <article aria-labelledby="staff-name" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: s.title, href: "/staff" }, { label: person.name }]} />

      <RecordHeader
        titleId="staff-name"
        title={person.name}
        photo={<PersonAvatar name={person.name} photoId={person.photoId} size="lg" label={false} />}
        badge={
          <>
            <Badge variant="soft" color={person.active ? "primary" : undefined}>{person.active ? t.active : t.inactive}</Badge>
            {person.leavesOn && <Badge variant="soft" color="warning">{s.lastDayOn(f.date(person.leavesOn))}</Badge>}
          </>
        }
        facts={facts}
        actions={
          edit && (
            <>
              <Link href={`${base}/edit`} className="btn">{words.common.edit}</Link>
              <StaffMore person={person} />
            </>
          )
        }
      />

      <RecordColumns
        main={
          <>
            <RecordSection
              id="creds"
              title={t.credentials}
              card={false}
              action={edit && person.active && types.length > 0 ? <CredentialDialog person={person} types={types} label={s.addCredential} /> : undefined}
            >
              <p className="-mt-2 text-secondary">
                {!person.active
                  ? t.inactiveNote
                  : person.required.length === 0
                  ? t.noneRequired
                  : problems
                    ? t.needAttention(problems, person.required.length)
                    : t.allCurrent(person.required.length)}
              </p>

              {person.required.length > 0 && (
                <CredentialRows
                  t={t}
                  f={f}
                  rows={person.required.map((r) => ({
                    key: r.type.id,
                    name: r.type.name,
                    credential: r.credential,
                    state: credentialState(r.state, lang),
                    when: credentialWhen(r.state, days(r.credential), lang),
                    // A credential that never expires is added once; there is nothing to renew.
                    action:
                      edit && person.active && (!r.credential || r.type.expires) ? (
                        <CredentialDialog person={person} types={types} renew={r.type} label={r.credential ? s.renew : s.addOne} />
                      ) : null,
                  }))}
                />
              )}

              {person.history.some((c) => c.latest && optional.some((t) => t.id === c.type.id)) && (
                <>
                  <Heading level={3} size={6} className="pt-2">{t.alsoOnFile}</Heading>
                  <CredentialRows
                    t={t}
                    f={f}
                    rows={person.history
                      .filter((c) => c.latest && optional.some((t) => t.id === c.type.id))
                      .map((c) => ({ key: c.id, name: c.type.name, credential: c, state: credentialState(c.state, lang), when: credentialWhen(c.state, days(c), lang), action: null }))}
                  />
                </>
              )}

              {replaced.length > 0 && (
                <Collapse ghost>
                  <CollapseTitle>{t.earlier(replaced.length)}</CollapseTitle>
                  <CollapseContent>
                    <CredentialRows
                      t={t}
                      f={f}
                      rows={replaced.map((c) => ({ key: c.id, name: c.type.name, credential: c, state: { text: t.replaced, tone: "muted" as const }, when: null, action: null }))}
                    />
                  </CollapseContent>
                </Collapse>
              )}
            </RecordSection>

            {office && <ChecklistsPanel data={office.checklists} person={person} office />}
            {office && <StaffDocumentsPanel list={office.documents} person={person} office />}
          </>
        }
        side={
          <>
            <RecordSection id="contact" title={t.contact} card={false} action={edit ? editLink(s.editContact) : undefined}>
              <Definitions
                layout="stack"
                rows={[
                  [t.email, <a key="e" href={`mailto:${person.email}`} className="link link-primary break-all">{person.email}</a>],
                  [
                    t.phone,
                    person.phone ? (
                      <a key="p" href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className="link link-primary">{person.phone}</a>
                    ) : (
                      <Muted key="p">{t.notSet}</Muted>
                    ),
                  ],
                  [t.languages, languageList(person.languages, lang)],
                  [t.startedLabel, person.startDate ? f.date(person.startDate) : <Muted key="s">{t.notSet}</Muted>],
                ]}
              />
            </RecordSection>

            <RecordSection id="role" title={t.roleAndTeam} card={false} action={edit ? editLink(s.editRole) : undefined}>
              <Definitions
                layout="stack"
                rows={[
                  [t.roles, roleList(person.roles, lang)],
                  [
                    t.supervisor,
                    person.supervisor ? (
                      <Link key="s" href={`/staff/${person.supervisor.id}`} className="link link-primary">{person.supervisor.name}</Link>
                    ) : (
                      <Muted key="s">{words.common.none}</Muted>
                    ),
                  ],
                  [
                    t.reports,
                    person.reports.length ? (
                      <ul key="r" className="flex flex-col gap-1">
                        {person.reports.map((p) => (
                          <li key={p.id}>
                            <Link href={`/staff/${p.id}`} className="link link-primary">{p.name}</Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <Muted key="r">{t.nobody}</Muted>
                    ),
                  ],
                  [t.region, person.region ?? <Muted key="g">{t.notSet}</Muted>],
                  [t.commute, person.commuteMiles > 0 ? f.miles(person.commuteMiles) : <Muted key="c">{t.notSet}</Muted>],
                  [t.payrollId, person.payrollId ? <span key="y" className="font-mono">{person.payrollId}</span> : <Muted key="y">{t.notSet}</Muted>],
                  [
                    t.signIn,
                    <div key="i" className="flex flex-wrap items-start justify-between gap-2">
                      <SignInState person={person} />
                      {invite && person.active && person.signIn !== "ready" && <InviteDialog person={person} />}
                    </div>,
                  ],
                  ...(delivers ? [[t.hourTarget, <HourTarget key="t" person={person} edit={edit} reports={reports} today={today} t={t} f={f} />] as [string, React.ReactNode]] : []),
                ]}
              />
            </RecordSection>

            {showClients && (
              <RecordSection
                id="caseload"
                title={t.clients}
                all={
                  person.clients.length > SHOWN
                    ? allClients
                      ? { href: `${base}#caseload`, label: words.office.records.fewer }
                      : { href: `${base}?all=clients#caseload`, label: r.allClients(person.clients.length) }
                    : null
                }
              >
                {person.clients.length ? (
                  <List hover>
                    {(allClients ? person.clients : person.clients.slice(0, SHOWN)).map((c) => (
                      <ListRow key={c.id} className="row-link-host">
                        <ListColGrow>
                          <Link href={`/individuals/${c.id}`} className="link link-primary row-link">{listName(c)}</Link>
                        </ListColGrow>
                        {c.status !== "active" && <Badge color="neutral" variant="soft">{terms.clientStatus[c.status]}</Badge>}
                      </ListRow>
                    ))}
                  </List>
                ) : (
                  <CardBody>
                    <EmptyState size="sm" title={t.noClients} description={t.noClientsText} />
                  </CardBody>
                )}
              </RecordSection>
            )}

            {/* SCHED-03: the hours a person who delivers visits can work; booking outside them asks first. */}
            {delivers && hours && (
              <RecordSection
                id="hours"
                title={hoursWords(lang).staff.title}
                card={false}
                action={edit ? <WeekHoursDialog who="staff" windows={hours.windows} zone={hours.zone} action={saveStaffHours.bind(null, person.id)} /> : undefined}
              >
                <WeekHoursList windows={hours.windows} empty={hoursWords(lang).staff.none} layout="stack" />
              </RecordSection>
            )}
          </>
        }
      />
    </article>
  );
}

type Member = StaffWords["visits"]["member"];

interface Row {
  key: string;
  name: string;
  credential: Credential | null;
  state: ReturnType<typeof credentialState> | { text: string; tone: "muted" };
  /** "in 11 days", "16 days ago": beside the one-word badge (D-62). */
  when: string | null;
  action: React.ReactNode;
}

/** A table that stacks each credential into a block on a narrow screen. */
function CredentialRows({ rows, t, f }: { rows: Row[]; t: Member; f: StaffFormat }) {
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <th scope="col">{t.credential}</th>
            <th scope="col">{t.number}</th>
            <th scope="col">{t.issued}</th>
            <th scope="col">{t.expires}</th>
            <th scope="col">{t.status}</th>
            <th scope="col"><span className="sr-only">{t.actions}</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row">{r.name}</th>
              <td data-label={t.number}><span className="font-mono">{r.credential?.number}</span></td>
              <td data-label={t.issued} className="whitespace-nowrap">{r.credential?.issuedOn && f.date(r.credential.issuedOn)}</td>
              <td data-label={t.expires} className="whitespace-nowrap">
                {r.credential && (r.credential.expiresOn ? f.date(r.credential.expiresOn) : <Muted>{t.noExpiry}</Muted>)}
              </td>
              <td>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <StateLabel {...r.state} />
                  {r.when && <span className="text-sm text-secondary">{r.when}</span>}
                </span>
              </td>
              <td className="text-right">{r.action}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/** DASH-04: the target that holds this month, any that start later, and a link to this month's hours. */
function HourTarget({ person, edit, reports, today, t, f }: { person: StaffDetail; edit: boolean; reports: boolean; today: string; t: Member; f: StaffFormat }) {
  const month = today.slice(0, 7);
  const now = person.hourTargets.find((t) => t.startsOn <= month);
  const later = person.hourTargets.filter((t) => t.startsOn > month).reverse();
  const current = now && now.hours > 0 ? now.hours : null;
  return (
    <span id="hour-target" className="flex scroll-mt-6 flex-col items-start gap-1">
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {current === null ? <Muted>{t.notSet}</Muted> : <span>{t.perMonth(current)}</span>}
        {edit && <HourTargetDialog person={person} current={current} />}
      </span>
      {later.map((target) => (
        <span key={target.startsOn} className="text-sm text-secondary">
          {t.from(target.hours > 0 ? t.perMonth(target.hours) : t.noTarget, f.month(target.startsOn))}
        </span>
      ))}
      {reports && <Link href={`/reports/hours?staff=${person.id}`} className="link link-primary text-sm">{t.hoursThisMonth}</Link>}
    </span>
  );
}
