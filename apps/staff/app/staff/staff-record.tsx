import Link from "next/link";
import { Card, CardBody, EmptyState, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { CredentialType, StaffAvailability, StaffChecklists, StaffDetail } from "@tendline/contracts";
import { hoursWords, listPageWords, type StaffFormat, type StaffWords } from "@tendline/i18n";
import { ShieldCheck, Clock, FileText } from "@tendline/ui/icons";
import { InviteDialog } from "@/app/settings/users/dialogs";
import { Muted } from "@/components/definitions";
import { RecentLogs, SHORT_ROWS } from "@/components/record-lists/record-lists";
import { RecentPeople } from "@/components/record-people/record-people";
import { RecordColumns, RecordSection } from "@/components/record-parts";
import { SignInState } from "@/components/sign-in-state";
import { StateLabel } from "@/components/state-label";
import { WeekHoursDialog } from "@/components/week-hours";
import { WeekHoursList } from "@/components/week-hours-list";
import { getWords } from "@/lib/lang";
import { languageList, roleList } from "@/lib/staff";
import type { staffFrame } from "./[id]/frame";
import { saveStaffHours } from "./actions";
import { credentialRows } from "./credentials";
import { CredentialDialog, HourTargetDialog } from "./dialogs";
import { LogOwnTime } from "./log-own-time";
import { GiveListButton, StaffUploadDialog } from "./people-controls";
import { CredentialsTable, DocumentsTable, TimeTable } from "./record-tables";
import { staffLists, staffPage, staffTab } from "./tabs";

type Frame = Awaited<ReturnType<typeof staffFrame>>;

/**
 * STAFF-01, STAFF-02 (D-131, D-161): the first tab of a staff record: the first three of each list with the way to its
 * own tab, beside the facts about the person, each card with its one Edit. A BCBA reading their team gets no Edit.
 */
export async function StaffOverview({ frame, types, today, hours }: { frame: Frame; types: CredentialType[]; today: string; /** SCHED-03: null when the reader may not see them. */ hours: StaffAvailability | null }) {
  const { lang, t: words, f } = await getWords();
  const { person, can, user, delivers, people, logs, time, documents, checklists, invite } = frame;
  const edit = can.staff;
  const t = words.visits.member;
  const s = words.visits.staff;
  const r = words.office.records.staff;
  const tab = words.office.records.tab;
  const seeAll = listPageWords(lang).record.seeAll;
  const id = person.id;
  const credentials = credentialRows(person);
  const editLink = (label: string) => (
    <Link href={`${staffPage(id)}/edit`} className="btn btn-sm max-sm:min-h-11" aria-label={label}>{words.common.edit}</Link>
  );
  const all = (key: "time" | "credentials" | "documents", n: number) => (n ? { href: staffTab(id, key), label: seeAll(n) } : null);

  return (
    <RecordColumns
      main={
        <>
          {people && <RecentPeople scope={{ of: "staff", id }} allHref={staffTab(id, "individuals")} />}
          {logs && <RecentLogs scope={{ of: "staff", id }} allHref={staffTab(id, "service-logs")} />}
          {time && (
            <RecordSection id="time" title={tab.time} card={false} action={user?.id === id ? <LogOwnTime /> : undefined} all={all("time", time.items.length)}>
              {time.items.length ? <TimeTable short staffId={id} items={time.items.slice(0, SHORT_ROWS)} /> : <Nothing icon={<Clock aria-hidden />} title={r.noTime} text={r.noTimeText} />}
            </RecordSection>
          )}
          <RecordSection
            id="creds"
            title={t.credentials}
            card={false}
            action={edit && person.active && types.length > 0 ? <CredentialDialog person={person} types={types} label={s.addCredential} /> : undefined}
            all={all("credentials", credentials.length)}
          >
            {credentials.length ? <CredentialsTable short person={person} items={credentials.slice(0, SHORT_ROWS)} types={types} edit={edit} /> : <Nothing icon={<ShieldCheck aria-hidden />} title={r.noCredentials} text={r.noCredentialsText} />}
          </RecordSection>
          {documents && (
            <RecordSection id="staff-documents" title={tab.documents} card={false} action={<StaffUploadDialog staffId={id} name={person.name} />} all={all("documents", documents.items.length)}>
              {documents.items.length ? (
                <DocumentsTable short items={documents.items.slice(0, SHORT_ROWS)} />
              ) : (
                <Nothing icon={<FileText aria-hidden />} title={words.people.documents.none} text={words.people.documents.noneOffice} />
              )}
            </RecordSection>
          )}
        </>
      }
      side={
        <>
          <RecordSection id="contact" title={t.contact} action={edit ? editLink(s.editContact) : undefined}>
            <CardBody>
              <MetadataList>
                <MetadataItem label={t.email}><a href={`mailto:${person.email}`} className="link link-primary wrap-anywhere">{person.email}</a></MetadataItem>
                <MetadataItem label={t.phone}>
                  {person.phone ? <a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className="link link-primary whitespace-nowrap">{person.phone}</a> : <Muted>{t.notSet}</Muted>}
                </MetadataItem>
                <MetadataItem label={t.languages}>{languageList(person.languages, lang)}</MetadataItem>
              </MetadataList>
            </CardBody>
          </RecordSection>

          <RecordSection id="role" title={t.roleAndTeam} action={edit ? editLink(s.editRole) : undefined}>
            <CardBody>
              <MetadataList>
                <MetadataItem label={t.roles}>{roleList(person.roles, lang)}</MetadataItem>
                <MetadataItem label={t.supervisor}>
                  {person.supervisor ? <Link href={staffPage(person.supervisor.id)} className="link link-primary">{person.supervisor.name}</Link> : <Muted>{words.common.none}</Muted>}
                </MetadataItem>
                {person.reports.length > 0 && (
                  <MetadataItem label={t.reports}>
                    <ul className="flex flex-col items-end gap-1">
                      {person.reports.map((p) => (
                        <li key={p.id}><Link href={staffPage(p.id)} className="link link-primary">{p.name}</Link></li>
                      ))}
                    </ul>
                  </MetadataItem>
                )}
                <MetadataItem label={t.region}>{person.region ?? <Muted>{t.notSet}</Muted>}</MetadataItem>
                {delivers && <MetadataItem label={t.hourTarget}><HourTarget person={person} edit={edit} reports={can.see.reports} today={today} t={t} f={f} /></MetadataItem>}
                <MetadataItem label={t.commute}>{person.commuteMiles > 0 ? f.miles(person.commuteMiles) : <Muted>{t.notSet}</Muted>}</MetadataItem>
                <MetadataItem label={t.payrollId}>{person.payrollId ?? <Muted>{t.notSet}</Muted>}</MetadataItem>
                <MetadataItem label={t.signIn}>
                  <span className="flex flex-col items-end gap-2">
                    <SignInState person={person} atEnd />
                    {invite && person.active && person.signIn !== "ready" && <InviteDialog person={person} />}
                  </span>
                </MetadataItem>
              </MetadataList>
            </CardBody>
          </RecordSection>

          {checklists && <Joining person={person} data={checklists} />}

          {/* SCHED-03: the hours a person who delivers visits can work; booking outside them asks first. */}
          {delivers && hours && (
            <RecordSection
              id="hours"
              title={hoursWords(lang).staff.title}
              card={false}
              action={edit ? <WeekHoursDialog who="staff" windows={hours.windows} zone={hours.zone} action={saveStaffHours.bind(null, id)} /> : undefined}
            >
              <WeekHoursList windows={hours.windows} empty={hoursWords(lang).staff.none} />
            </RecordSection>
          )}
        </>
      }
    />
  );
}

function Nothing({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={icon} title={title} description={text} />
      </CardBody>
    </Card>
  );
}

/** STAFF-06: how far each list is; the steps themselves open beside the record. With no list yet, the button that starts one. */
async function Joining({ person, data }: { person: StaffDetail; data: StaffChecklists }) {
  const { t, terms, f } = await getWords();
  const w = t.people.checklists;
  const r = t.office.records.staff;
  return (
    <RecordSection id="staff-checklists" title={r.joining} all={data.lists.length ? { href: staffLists(person.id), label: data.lists.length > 1 ? r.seeLists : r.seeList } : null}>
      <CardBody className="gap-3">
        {data.lists.length ? (
          <ul className="flex flex-col">
            {data.lists.map((l) => (
              <li key={l.list} className="flex items-center justify-between gap-3 border-t border-base-200 py-3 first:border-t-0 first:pt-0 last:pb-0">
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">{terms.checklist[l.list]}</span>
                  <span className="text-sm text-secondary">{w.started(f.dateShort(l.givenOn))}</span>
                </span>
                <StateLabel text={w.progress(l.done, l.items.length)} tone={l.done === l.items.length ? "ok" : "waiting"} />
              </li>
            ))}
          </ul>
        ) : (
          <>
            <p className="text-secondary">{w.noneText}</p>
            {data.canGive.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {data.canGive.map((list) => <GiveListButton key={list} staffId={person.id} list={list} label={list === "onboarding" ? w.startOnboarding : w.startOffboarding} />)}
              </div>
            )}
          </>
        )}
      </CardBody>
    </RecordSection>
  );
}

type Member = StaffWords["visits"]["member"];

/** DASH-04: the target that holds this month, any that start later, and a link to this month's hours. */
function HourTarget({ person, edit, reports, today, t, f }: { person: StaffDetail; edit: boolean; reports: boolean; today: string; t: Member; f: StaffFormat }) {
  const month = today.slice(0, 7);
  const now = person.hourTargets.find((t) => t.startsOn <= month);
  const later = person.hourTargets.filter((t) => t.startsOn > month).reverse();
  const current = now && now.hours > 0 ? now.hours : null;
  return (
    <span id="hour-target" className="flex scroll-mt-6 flex-col items-end gap-1 text-end">
      <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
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
