// D-161: the tables of a staff record: time, credentials and files. `short`: the first few, on Overview, with no sorting.
import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import {
  CREDENTIAL_SORT_START,
  PERSON_TIME_SORT_START,
  STAFF_DOCUMENT_SORT_START,
  type Credential,
  type CredentialSort,
  type CredentialType,
  type PersonTimeRow,
  type PersonTimeSort,
  type StaffDetail,
  type StaffDocument,
  type StaffDocumentSort,
} from "@tendline/contracts";
import { timeKindName, type StaffWords } from "@tendline/i18n";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { entryState, hourNumber } from "@/app/time/parts";
import { Muted } from "@/components/definitions";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel, type Tone } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { credentialState, credentialWhen } from "@/lib/staff";
import type { CredentialRow } from "./credentials";
import { CredentialDialog } from "./dialogs";
import { EditStaffDocumentDialog, RemoveStaffDocumentButton } from "./people-controls";
import { expiry } from "./people-panels";

type Columns<K extends string> = Record<K, SortColumn<K>>;
export function timeColumns(t: StaffWords): Columns<PersonTimeSort> {
  const w = t.office.records.staff;
  return { day: { key: "day", label: w.day, holds: "date" }, hours: { key: "hours", label: w.hours, holds: "number" }, status: { key: "status", label: t.visits.member.status, holds: "status" } };
}
export function credentialColumns(t: StaffWords): Columns<CredentialSort> {
  const w = t.office.records.staff;
  return { name: { key: "name", label: t.visits.member.credential, holds: "text" }, number: { key: "number", label: w.number, holds: "text" }, ends: { key: "ends", label: w.ends, holds: "date" } };
}
export function documentColumns(t: StaffWords): Columns<StaffDocumentSort> {
  const w = t.people.documents;
  return { name: { key: "name", label: w.document, holds: "text" }, added: { key: "added", label: w.added, holds: "date" }, by: { key: "by", label: t.office.records.staff.addedBy, holds: "text" } };
}

function Head<K extends string>({ column, start, short, className }: { column: SortColumn<K>; start: string; short: boolean; className?: string }) {
  if (short) return <th scope="col" className={className}>{column.label}</th>;
  return <SortHead column={column} start={start} {...(className ? { className } : {})} />;
}

/** Where a row of time stands: a day of visits by its service logs, an entry by its own decision. */
export function timeState(x: PersonTimeRow, words: Awaited<ReturnType<typeof getWords>>): { text: string; tone: Tone } {
  const w = words.t.office.records.staff;
  if (x.kind === "entry") return entryState(x.entry, words);
  if (x.todo) return { text: w.toSubmit, tone: "warning" };
  return x.review ? { text: w.toReview, tone: "waiting" } : { text: words.terms.timeEntryStatus.approved, tone: "ok" };
}

/** TIME-01: a day's visits as one row, and each entry of other work. A row opens that week on Time and mileage. */
export async function TimeTable({ staffId, items, short = false }: { staffId: string; items: PersonTimeRow[]; short?: boolean }) {
  const words = await getWords();
  const { lang, t, f } = words;
  const w = t.office.records.staff;
  const col = timeColumns(t);
  const head = { start: PERSON_TIME_SORT_START, short };
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{t.office.records.tab.time}</caption>
        <thead>
          <tr>
            <Head column={col.day} {...head} />
            <th scope="col">{w.what}</th>
            <Head column={col.hours} className="text-end" {...head} />
            <Head column={col.status} {...head} />
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((x) => {
            const id = x.kind === "entry" ? x.entry.id : x.day;
            const what = x.kind === "entry" ? timeKindName(x.entry.kind, lang) : w.visits;
            const more = x.kind === "entry" ? x.entry.note : w.visitCount(x.visits, x.sessions);
            return (
              <RowShown key={id} id={id}>
                <tr className="row-link-host">
                  <th scope="row" className="font-normal whitespace-nowrap">
                    <Link href={`/time?tab=team&person=${staffId}&week=${x.day}${x.kind === "entry" ? `&open=${id}` : ""}`} className="row-link font-semibold">{f.label(f.shortDay(x.day))}</Link>
                  </th>
                  <td className="w-1/2 max-w-64 @max-xl:max-w-none @max-xl:basis-full">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold">{what}</span>
                      {more && <span className="truncate text-sm text-secondary">{more}</span>}
                    </span>
                  </td>
                  <td data-label={w.hours} className="text-end tabular-nums">{hourNumber(x.minutes, lang)}</td>
                  <td><StateLabel {...timeState(x, words)} /></td>
                  <OpenCell />
                </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

/** STAFF-02: what a person has and must have. The button on a row renews it, or adds the one that is missing. */
export async function CredentialsTable({ person, items, types, edit, short = false }: { person: StaffDetail; items: CredentialRow[]; types: CredentialType[]; edit: boolean; short?: boolean }) {
  const { lang, t, f } = await getWords();
  const m = t.visits.member;
  const s = t.visits.staff;
  const w = t.office.records.staff;
  const col = credentialColumns(t);
  const head = { start: CREDENTIAL_SORT_START, short };
  const buttons = edit && person.active;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{m.credentials}</caption>
        <thead>
          <tr>
            <Head column={col.name} {...head} />
            <Head column={col.number} {...head} />
            {!short && <th scope="col">{m.issued}</th>}
            <Head column={col.ends} {...head} />
            <th scope="col">{m.status}</th>
            {buttons && <th scope="col" className="w-px"><span className="sr-only">{m.actions}</span></th>}
          </tr>
        </thead>
        <tbody>
          {items.map((r) => {
            const c = r.credential;
            const kind = types.find((x) => x.id === r.type.id);
            const when = credentialWhen(r.state, c?.daysLeft ?? null, lang);
            return (
              <RowShown key={r.id} id={r.id}>
                <tr>
                  <th scope="row">{r.type.name}</th>
                  <td data-label={w.number}>{c?.number || <Muted>{t.common.none}</Muted>}</td>
                  {!short && <td data-label={m.issued} className="whitespace-nowrap">{c?.issuedOn ? f.date(c.issuedOn) : <Muted>{t.common.none}</Muted>}</td>}
                  <td data-label={w.ends} className="whitespace-nowrap">{c ? (c.expiresOn ? f.date(c.expiresOn) : <Muted>{m.noExpiry}</Muted>) : <Muted>{t.common.none}</Muted>}</td>
                  <td>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <StateLabel {...credentialState(r.state, lang)} />
                      {when && <span className="text-sm text-secondary">{when}</span>}
                    </span>
                  </td>
                  {buttons && (
                    <td className="w-px text-end">
                      {/* One that never ends is added once; there is nothing to renew. */}
                      {kind && r.required && (!c || kind.expires) && <CredentialDialog person={person} types={types} renew={kind} label={c ? s.renew : s.addOne} />}
                    </td>
                  )}
                </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

/** STAFF-02: the ones a newer one replaced. */
export async function ReplacedTable({ items }: { items: Credential[] }) {
  const { t, f } = await getWords();
  const m = t.visits.member;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{m.earlier(items.length)}</caption>
        <thead>
          <tr>
            <th scope="col">{m.credential}</th>
            <th scope="col">{t.office.records.staff.number}</th>
            <th scope="col">{t.office.records.staff.ends}</th>
            <th scope="col">{m.status}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((c) => (
            <tr key={c.id}>
              <th scope="row">{c.type.name}</th>
              <td data-label={t.office.records.staff.number}>{c.number || <Muted>{t.common.none}</Muted>}</td>
              <td data-label={t.office.records.staff.ends} className="whitespace-nowrap">{c.expiresOn ? f.date(c.expiresOn) : <Muted>{m.noExpiry}</Muted>}</td>
              <td><StateLabel text={m.replaced} tone="muted" /></td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/** STAFF-05: the files on the record. On Overview a row opens its file; on the tab each also has Edit and Remove. */
export async function DocumentsTable({ items, short = false }: { items: StaffDocument[]; short?: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.people.documents;
  const col = documentColumns(t);
  const head = { start: STAFF_DOCUMENT_SORT_START, short };
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            <Head column={col.name} {...head} />
            {!short && <th scope="col">{w.expires}</th>}
            <Head column={col.added} {...head} />
            <Head column={col.by} {...head} />
            {short ? <OpenHead label={t.shared.index.open} /> : <th scope="col" className="w-px"><span className="sr-only">{w.actions}</span></th>}
          </tr>
        </thead>
        <tbody>
          {items.map((d) => {
            const state = expiry(d.daysLeft, w);
            return (
              <RowShown key={d.id} id={d.id}>
                <tr className={short ? "row-link-host" : undefined}>
                  <th scope="row" className="max-w-72 font-normal @max-xl:max-w-none">
                    <span className="flex min-w-0 flex-col">
                      <a href={`/staff-documents/${d.id}/file`} target="_blank" rel="noopener" className={`truncate font-semibold ${short ? "row-link" : "link link-hover"}`}>{d.title}</a>
                      <span className="truncate text-sm text-secondary">{terms.staffDocumentKind[d.kind]}</span>
                    </span>
                  </th>
                  {!short && (
                    <td data-label={w.expires}>
                      {d.expiresOn ? (
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="whitespace-nowrap">{f.dateShort(d.expiresOn)}</span>
                          {state && <StateLabel {...state} />}
                        </span>
                      ) : (
                        <Muted>{w.noExpiry}</Muted>
                      )}
                    </td>
                  )}
                  <td data-label={w.added} className="whitespace-nowrap">{f.dateShort(d.uploadedOn)}</td>
                  <td>
                    {d.uploadedBy ? (
                      <span className="flex min-w-0 items-center gap-2">
                        <PersonAvatar name={d.uploadedBy.name} photoId={null} size="xs" label={false} className="flex-none" />
                        <span className="min-w-0">{d.uploadedBy.name}</span>
                      </span>
                    ) : (
                      <Muted>{t.common.none}</Muted>
                    )}
                  </td>
                  {short ? (
                    <OpenCell />
                  ) : (
                    <td className="w-px whitespace-nowrap">
                      <span className="flex justify-end gap-2">
                        <EditStaffDocumentDialog document={d} />
                        <RemoveStaffDocumentButton document={d} />
                      </span>
                    </td>
                  )}
                </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
