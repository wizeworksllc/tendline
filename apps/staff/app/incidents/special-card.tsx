import Link from "next/link";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { Incident, LocalTime, SirSent, SpecialReportCenter } from "@tendline/contracts";
import { CircleCheck } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import type { getWords } from "@/lib/lang";
import { ConfirmSpecial, NotNeededDialog, OtherReportDialog, RecordDialog, StartSpecial, UndoSpecial, UpdateDialog, WithdrawDialog } from "./special-dialogs";

type Words = Awaited<ReturnType<typeof getWords>>;
type People = { id: string; name: string }[];

/** Minutes from one time on the agency's clock to another. */
export const minutesBetween = (from: LocalTime, to: LocalTime) => Math.round((Date.parse(`${to.day}T${to.time}:00Z`) - Date.parse(`${from.day}T${from.time}:00Z`)) / 60_000);

/** Where a center takes reports: its phone, fax and online form, each to use as it is. */
function Contacts({ c, words }: { c: SpecialReportCenter; words: Words }) {
  const t = words.t.quality.special;
  const role = c.roles.map((r) => (r === "case" ? t.caseCenter : t.vendorCenter)).join(" · ");
  return (
    <Card>
      <CardBody className="gap-1 p-4">
      <span className="font-semibold">{c.name}</span>
      {role && <span className="text-sm text-secondary">{role}</span>}
      {c.phone || c.fax || c.formUrl ? (
        <dl className="flex flex-col gap-1 text-sm">
          {/* Each pair wraps as a whole, so a number never breaks over two lines. */}
          {c.phone && (
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt className="text-secondary">{t.phone}</dt>
              <dd className="whitespace-nowrap"><a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="link">{c.phone}</a></dd>
            </div>
          )}
          {c.fax && (
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt className="text-secondary">{t.fax}</dt>
              <dd className="whitespace-nowrap tabular-nums">{c.fax}</dd>
            </div>
          )}
          {c.formUrl && (
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt className="text-secondary">{t.form}</dt>
              <dd className="whitespace-nowrap"><a href={c.formUrl} target="_blank" rel="noopener noreferrer" className="link">{t.openForm}</a></dd>
            </div>
          )}
        </dl>
      ) : (
        <p className="text-sm text-secondary">{t.noContact}</p>
      )}
      </CardBody>
    </Card>
  );
}

/** One numbered step: done with a tick, or waiting with what to do. */
function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${done ? "bg-success/15 text-success" : "bg-base-200 text-secondary"}`}>
        {done ? <CircleCheck className="size-4" /> : n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Heading level={3} size={6}>{title}</Heading>
        {children}
      </div>
    </li>
  );
}

/**
 * QA-05, QA-06 (D-102): the incident's special report, for the office. To
 * confirm: who answered what, the deadline, and Confirm or Not needed.
 * Confirmed: the steps in order, each with its due time or what was done.
 */
export function SpecialCard({ incident, people, me, now, words }: { incident: Incident; people: People; me: string | null; now: LocalTime; words: Words }) {
  const { lang, t: all, terms, f } = words;
  const t = all.quality.special;
  const sr = incident.special;
  const when = (x: LocalTime) => f.label(f.dayTime(x, now.day));
  const left = (due: LocalTime) => t.left(minutesBetween(now, due));
  const made = (s: SirSent) => t.made(terms.sirHow[s.how], when(s.at), s.by.name);
  const step = { people, me, now };

  if (!sr) {
    if (!incident.can.special) return null;
    return (
      <Card>
        <CardBody className="gap-3">
          <Heading level={2} size={5}>{t.title}</Heading>
          <p className="text-sm text-secondary">{t.startText}</p>
          <div className="flex flex-wrap gap-2"><StartSpecial incidentId={incident.id} /></div>
        </CardBody>
      </Card>
    );
  }

  const names = new Intl.ListFormat(lang, { type: "conjunction" }).format(sr.centers.map((c) => c.shortName ?? c.name));
  const late = (due: LocalTime) => minutesBetween(now, due) < 0;
  const dueLine = (due: LocalTime) => <p className={`text-sm ${late(due) ? "font-semibold text-error" : "text-warning"}`}>{t.dueBy(when(due), left(due))}</p>;
  const tone = sr.state === "confirmed" ? (sr.next === "updates" ? "ok" : "warning") : sr.state === "to_confirm" ? "warning" : "muted";
  const agencies = sr.entries.filter((e) => e.kind === "agency");
  const updates = sr.entries.filter((e) => e.kind === "update");

  return (
    <Card className="border-warning/40">
      <CardBody className="gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Heading level={2} size={5}>{t.title}</Heading>
          <StateLabel text={terms.specialReportState[sr.state]} tone={tone} />
        </div>

        {sr.state === "to_confirm" && (
          <>
            {incident.sirAnswers && incident.sirAnswers.length > 0 && (
              <div className="flex flex-col gap-1">
                <p>{t.answered(incident.reportedBy.name)}</p>
                <ul className="list-disc ps-5">{incident.sirAnswers.map((a) => <li key={a}>{terms.sirAnswer[a]}</li>)}</ul>
              </div>
            )}
            <p className="text-sm text-secondary">{t.why}</p>
            <p className={`text-sm ${late(sr.firstDue) ? "font-semibold text-error" : ""}`}>{t.ifOne(names, when(sr.firstDue), left(sr.firstDue))}</p>
            <div className="flex flex-wrap gap-2">
              <ConfirmSpecial id={sr.id} />
              <NotNeededDialog id={sr.id} />
            </div>
          </>
        )}

        {sr.state === "not_needed" && sr.decided && (
          <>
            <p className="text-sm text-secondary">{t.decidedNo(sr.decided.by, when(sr.decided.at))}</p>
            <p className="whitespace-pre-line">{`“${sr.decided.note}”`}</p>
            <div className="flex flex-wrap gap-2"><UndoSpecial id={sr.id} /></div>
          </>
        )}

        {(sr.state === "confirmed" || sr.state === "withdrawn") && (
          <>
            {sr.decided && <p className="text-sm text-secondary">{t.decidedYes(sr.decided.by, when(sr.decided.at))}</p>}
            {sr.withdrawn && (
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold">{t.withdrawn(sr.withdrawn.by, when(sr.withdrawn.at))}</p>
                <p className="whitespace-pre-line">{`“${sr.withdrawn.reason}”`}</p>
              </div>
            )}
            <ol className="flex flex-col gap-5">
              <Step n={1} title={t.first} done={!!sr.first}>
                {sr.first ? (
                  <p className="text-sm">
                    {made(sr.first)}
                    {sr.first.ref && <span className="block text-secondary">{t.ref(sr.first.ref)}</span>}
                  </p>
                ) : (
                  <>
                    {dueLine(sr.firstDue)}
                    <p className="text-sm text-secondary">{t.firstText(names)}</p>
                    <div className="grid gap-2 md:grid-cols-2">{sr.centers.map((c) => <Contacts key={c.id} c={c} words={words} />)}</div>
                    {sr.state === "confirmed" && <div><RecordDialog id={sr.id} kind="first" step={step} centers={sr.centers} /></div>}
                  </>
                )}
              </Step>
              <Step n={2} title={t.written} done={!!sr.sent}>
                {sr.sent ? (
                  <p className="text-sm">
                    {made(sr.sent)}
                    <span className="block text-secondary">{`${t.sentTo}: ${new Intl.ListFormat(lang, { type: "conjunction" }).format(sr.centers.filter((c) => sr.sent!.to.includes(c.id)).map((c) => c.shortName ?? c.name))}`}</span>
                    {sr.sent.ref && <span className="block text-secondary">{t.ref(sr.sent.ref)}</span>}
                    <Link href={`/incidents/${incident.id}/special-report`} className="btn btn-sm mt-2">{t.open}</Link>
                  </p>
                ) : (
                  <>
                    {dueLine(sr.writtenDue)}
                    <p className="text-sm text-secondary">{t.writtenText}</p>
                    {sr.first && <div className="grid gap-2 md:grid-cols-2">{sr.centers.map((c) => <Contacts key={c.id} c={c} words={words} />)}</div>}
                    {sr.state === "confirmed" && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <Link href={`/incidents/${incident.id}/special-report`} className="btn btn-primary">{t.fillIn}</Link>
                        <RecordDialog id={sr.id} kind="sent" step={step} centers={sr.centers} />
                        <span className="text-sm text-secondary">{t.answeredOf(sr.written.answered, sr.written.total)}</span>
                      </div>
                    )}
                  </>
                )}
              </Step>
              <Step n={3} title={t.other} done={agencies.length > 0}>
                <p className="text-sm text-secondary">{t.otherText}</p>
                {agencies.length ? (
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {agencies.map((e) => (
                      <li key={e.id}>
                        <span className="font-semibold">{e.agency === "other" ? e.office : terms.sirAgency[e.agency!]}</span>
                        {e.agency !== "other" && e.office && <span>{` · ${e.office}`}</span>}
                        <span className="block text-secondary">{[`${when(e.at)}, ${e.by.name}`, e.number && t.ref(e.number)].filter(Boolean).join(" · ")}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-secondary">{t.noOther}</p>
                )}
                {sr.state === "confirmed" && <div><OtherReportDialog id={sr.id} step={step} /></div>}
              </Step>
              <Step n={4} title={t.updates} done={updates.length > 0}>
                {!sr.sent ? (
                  <p className="text-sm text-secondary">{t.updatesWait}</p>
                ) : updates.length ? (
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {updates.map((e) => (
                      <li key={e.id}>
                        <span className="whitespace-pre-line">{e.note}</span>
                        <span className="block text-secondary">{made({ how: e.how ?? "other", at: e.at, by: e.by, ref: "" })}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-secondary">{t.noUpdates}</p>
                )}
                {sr.state === "confirmed" && sr.sent && <div><UpdateDialog id={sr.id} step={step} /></div>}
              </Step>
            </ol>
            {sr.state === "confirmed" && (
              <div className="flex flex-wrap items-center gap-x-4 border-t border-base-300 pt-3">
                {sr.first ? <WithdrawDialog id={sr.id} step={step} /> : <UndoSpecial id={sr.id} />}
              </div>
            )}
          </>
        )}
      </CardBody>
    </Card>
  );
}
