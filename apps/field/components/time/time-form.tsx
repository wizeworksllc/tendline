"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Alert, AlertDescription, Button, Card, CardBody, Field, FieldControl, FieldDescription, FieldLabel, Fieldset, FieldsetLegend, Heading, Input, Label, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { TIME_NOTE_MAX, type TimeEntry, type TimeEntryInput, type TimeKind } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { ConsequenceDialog } from "@tendline/ui/consequence-dialog";
import { DateField } from "@tendline/ui/date-field";
import { CircleAlert, Send, Trash2, Undo2 } from "@tendline/ui/icons";
import { removeTime, saveTime } from "@/app/time/actions";
import { ActionFooter } from "@/components/action-footer";
import { OnePick } from "@/components/crisis/picks";
import { useDoneBar } from "@/components/done-bar";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { mondayOf } from "@/lib/days";
import { shortName } from "@/lib/format";
import { timeHref } from "@/lib/time";

const minutesOf = (hhmm: string) => (/^\d{2}:\d{2}$/.test(hhmm) ? Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) : null);

/**
 * TIME-01, TIME-03 (D-101): log time outside visits, or change or fix an
 * entry not yet approved. The kind is one tap; the length shows as the times
 * change. From 1280 px it is beside the list; under that it is the page, with
 * the button in the footer. Times are on this device's clock (D-26).
 */
export function TimeForm({ kinds, clients, today, thisWeek, entry, supervisor, cancelHref }: { kinds: TimeKind[]; clients: Array<{ id: string; name: string }>; today: string; thisWeek: string; entry: TimeEntry | null; supervisor: string | null; cancelHref: string }) {
  const { lang, t, f } = useWords();
  const w = t.travel;
  const h = hoursWords(lang).time;
  const router = useRouter();
  const bar = useDoneBar();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [kind, setKind] = useState<string | null>(entry?.kind.id ?? null);
  const [from, setFrom] = useState(entry?.start ?? "09:00");
  const [to, setTo] = useState(entry?.end ?? "10:00");
  const [asking, setAsking] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removing, startRemove] = useTransition();
  // A kind the agency has since hidden stays on the entry that has it.
  const choices = entry && !kinds.some((k) => k.id === entry.kind.id) ? [...kinds, entry.kind] : kinds;
  const people = entry?.client && !clients.some((c) => c.id === entry.client!.id) ? [...clients, entry.client] : clients;
  const fixing = entry?.status === "sent_back";
  const a = minutesOf(from);
  const b = minutesOf(to);
  const length = a !== null && b !== null ? b - a : null;
  const badTimes = length !== null && length <= 0;
  const missing = [!kind && h.kind, badTimes && h.end].filter((x): x is string => !!x);
  const stop = tried && missing.length > 0;
  // The week of a day, left out of the address when it is this week.
  const weekOf = (day: string) => (mondayOf(day) === thisWeek ? null : day);

  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (missing.length) {
      setTried(true);
      return;
    }
    const data = new FormData(e.currentTarget);
    const body: TimeEntryInput = {
      kindId: kind!,
      clientId: String(data.get("clientId") ?? "") || null,
      day: String(data.get("day") ?? ""),
      start: from,
      end: to,
      note: String(data.get("note") ?? "").trim() || null,
    };
    start(async () => {
      const r = await saveTime(entry?.id ?? null, body);
      if ("error" in r) {
        setError(r.error);
        return;
      }
      const open = timeHref({ week: weekOf(r.day), open: r.id });
      bar?.show({ title: fixing ? w.sentAgain : entry ? w.savedTitle : w.logged, text: w.approvesNext(supervisor), href: open });
      // From 1280 px the entry opens beside the list; on a smaller screen the list comes back with the bar.
      router.push(window.matchMedia("(min-width: 80rem)").matches ? open : timeHref({ week: weekOf(r.day) }));
    });
  }

  const say = (
    <p aria-live="polite" className={`text-sm ${stop ? "font-semibold text-error" : "text-secondary"}`}>
      {stop ? (missing.length > 1 ? w.missingN(missing.length) : w.answerFirst(missing[0]!)) : w.approves(supervisor)}
    </p>
  );
  const row = (
    <>
      {error && (
        <Alert color="error" variant="soft" role="alert" className="py-2">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {say}
      <Button type="submit" color="primary" size="lg" disabled={pending || removing} className="w-full md:w-auto md:px-8">
        <Send aria-hidden />
        {pending ? w.saving : fixing ? w.sendAgain : entry ? w.saveChanges : w.logTitle}
      </Button>
    </>
  );

  return (
    <form onSubmit={send} noValidate className="flex flex-col">
      <Card className="@container">
        <CardBody className="gap-5">
          <div className="flex items-center justify-between gap-3 max-xl:hidden">
            <Heading level={2} size={4}>{fixing ? w.fixTitle : entry ? w.changeTitle : w.logTitle}</Heading>
            <Button onClick={() => router.push(cancelHref)}>{w.cancel}</Button>
          </div>
          {fixing && (
            <Alert color="warning" variant="soft">
              <Undo2 aria-hidden />
              <AlertDescription className="flex flex-col gap-0.5">
                <span className="font-semibold">{w.sentBackHead(entry.decided?.by?.name ?? supervisor)}</span>
                {entry.decided?.note && <span>{`“${entry.decided.note}”`}</span>}
              </AlertDescription>
            </Alert>
          )}
          <Fieldset className="flex flex-col gap-2">
            <FieldsetLegend className="font-semibold">{h.kind}</FieldsetLegend>
            <OnePick label={h.kind} value={kind} choices={choices.map((k) => ({ value: k.id, text: timeKindName(k, lang) }))} onPick={setKind} />
            {tried && !kind && (
              <span data-miss className="flex items-center gap-1.5 text-sm text-error">
                <CircleAlert aria-hidden className="size-4 shrink-0" />
                {w.chooseOne}
              </span>
            )}
          </Fieldset>
          {people.length > 0 && (
            <Field>
              <FieldLabel className="font-semibold">{h.client} <OptionalMark /></FieldLabel>
              <FieldControl render={<NativeSelect />} name="clientId" defaultValue={entry?.client?.id ?? ""}>
                <option value="">{w.noIndividual}</option>
                {people.map((c) => <option key={c.id} value={c.id}>{shortName(c.name)}</option>)}
              </FieldControl>
              <FieldDescription>{h.clientHint}</FieldDescription>
            </Field>
          )}
          <div className="grid grid-cols-2 gap-4 @xl:grid-cols-[2fr_1fr_1fr]">
            <div className="col-span-2 flex flex-col gap-1.5 @xl:col-span-1">
              <Label id="time-day-label" className="font-semibold">{h.day}</Label>
              <DateField mode="type" lang={lang} name="day" labelledBy="time-day-label" max={today} defaultValue={entry?.day ?? today} required />
            </div>
            <Field>
              <FieldLabel className="font-semibold">{h.start}</FieldLabel>
              <FieldControl render={<Input type="time" />} value={from} onChange={(e) => setFrom(e.currentTarget.value)} required />
            </Field>
            <Field invalid={badTimes}>
              <FieldLabel className="font-semibold">{h.end}</FieldLabel>
              <FieldControl render={<Input type="time" />} value={to} onChange={(e) => setTo(e.currentTarget.value)} required aria-describedby="time-length" />
            </Field>
          </div>
          <p id="time-length" aria-live="polite" className={`-mt-2 text-sm ${badTimes ? "flex items-center gap-1.5 font-semibold text-error" : "text-secondary"}`}>
            {badTimes ? (
              <>
                <CircleAlert aria-hidden className="size-4 shrink-0" />
                {w.endAfterStart}
              </>
            ) : length !== null ? (
              `${w.length}: ${f.duration(length)}`
            ) : null}
          </p>
          <Field>
            <FieldLabel className="font-semibold">{h.note} <OptionalMark /></FieldLabel>
            <FieldControl render={<Textarea rows={3} maxLength={TIME_NOTE_MAX} />} name="note" defaultValue={entry?.note ?? ""} />
            <FieldDescription>{h.noteHint}</FieldDescription>
          </Field>
          {entry && (
            <div>
              <Button type="button" onClick={() => setAsking(true)} disabled={pending}>
                <Trash2 aria-hidden />
                {h.remove}
              </Button>
              <ConsequenceDialog
                open={asking}
                onOpenChange={setAsking}
                title={h.removeTitle}
                lines={[{ tone: "main", result: h.removeResult, detail: h.removeText(timeKindName(entry.kind, lang)) }]}
                error={removeError}
                confirmLabel={h.removeButton}
                pendingLabel={h.removing}
                cancelLabel={h.keep}
                loadingLabel={h.removing}
                pending={removing}
                onConfirm={() =>
                  startRemove(async () => {
                    const out = await removeTime(entry.id);
                    if ("error" in out) {
                      setRemoveError(out.error);
                      return;
                    }
                    // The list comes back without it: nothing is left to open.
                    setAsking(false);
                    bar?.show(null);
                    router.push(timeHref({ week: weekOf(entry.day) }));
                  })
                }
              />
            </div>
          )}
        </CardBody>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-base-300 px-6 py-3.5 max-lg:hidden [&>p]:mr-auto">{row}</div>
      </Card>
      <div className="lg:hidden">
        <ActionFooter>{row}</ActionFooter>
      </div>
    </form>
  );
}
