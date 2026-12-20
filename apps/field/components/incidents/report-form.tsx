"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Alert, AlertDescription, Button, Card, CardBody, Field, FieldControl, FieldDescription, FieldLabel, Fieldset, FieldsetLegend, Heading, Input, Label, MultiSelect, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { INCIDENT_MAX, SIR_ANSWERS, type Incident, type IncidentAnswer, type IncidentInput, type IncidentOptions, type SirAnswer } from "@tendline/contracts";
import { DateField } from "@tendline/ui/date-field";
import { AlertTriangle, CircleAlert, PhoneCall, Send } from "@tendline/ui/icons";
import { sendIncident } from "@/app/incidents/actions";
import { kindName } from "@/app/incidents/kind";
import { ActionFooter } from "@/components/action-footer";
import { ManyPick, OnePick } from "@/components/crisis/picks";
import { useDoneBar } from "@/components/done-bar";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { clientName } from "@/lib/format";
import { incidentsHref } from "@/lib/incidents";

type Hurt = "yes" | "no";
/** D-102: an answer to "Did any of these happen?", or None of these. */
type Sir = SirAnswer | "none";

/** A red line under the field that is missing, said again in the footer. */
function Miss({ id, show, children }: { id: string; show: boolean; children: ReactNode }) {
  if (!show) return null;
  return (
    <span id={id} data-miss className="flex items-center gap-1.5 text-sm text-error">
      <CircleAlert aria-hidden className="size-4 shrink-0" />
      {children}
    </span>
  );
}

/**
 * QA-01 (D-100): report an incident, or change one until it is reviewed. From
 * 1280 px it is beside the list; under that it is the page, with Send in the
 * footer. A visit under way fills in who and where. The kind is one tap, and
 * "Was anyone hurt?" opens the injuries only when someone was.
 */
export function ReportForm({ options, was, about, cancelHref }: { options: IncidentOptions; was: Incident | null; about: string | null; cancelHref: string }) {
  const { lang, t, terms } = useWords();
  const w = t.incidents;
  const router = useRouter();
  const bar = useDoneBar();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [tries, setTries] = useState(0);
  // A refused send goes to the first answer that is missing.
  useEffect(() => {
    if (!tries) return;
    const first = document.querySelector("[data-miss]");
    first?.parentElement?.scrollIntoView({ block: "center", behavior: "smooth" });
    first?.parentElement?.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
  }, [tries]);
  const underWay = !was ? options.underWay : null;
  const known = (id: string | null | undefined) => (id && options.clients.some((c) => c.id === id) ? id : null);
  const startClient = was ? (was.client?.id ?? "") : (known(about) ?? known(underWay?.clientId) ?? "");
  const [clientId, setClientId] = useState(startClient);
  const fromVisit = !was && !known(about) && !!underWay?.clientId && clientId === underWay.clientId;
  const [place, setPlace] = useState(was?.place ?? (underWay ? (underWay.facility ?? (underWay.location === "facility" ? "" : w.where[underWay.location])) : ""));
  const [kind, setKind] = useState<string | null>(was?.kind.id ?? null);
  const [what, setWhat] = useState(was?.whatHappened ?? "");
  const [hurt, setHurt] = useState<Hurt | null>(was ? (was.injuries ? "yes" : "no") : null);
  const [injuries, setInjuries] = useState(was?.injuries ?? "");
  const [did, setDid] = useState(was?.actionTaken ?? "");
  // A report from before the question starts unanswered.
  const [sir, setSir] = useState<Sir[]>(was?.sirAnswers ? (was.sirAnswers.length ? was.sirAnswers : ["none"]) : []);
  // None of these stands alone: choosing it clears the rest, and choosing one of the rest clears it.
  const pickSir = (next: Sir[]) => setSir(next.includes("none") && !sir.includes("none") ? ["none"] : next.filter((x) => x !== "none"));
  const flagged = sir.some((x) => x !== "none");
  const people = options.people.map((p) => ({ value: p.id, label: p.name }));
  // A kind the agency has since hidden stays on a report that has it.
  const kinds = was && !options.kinds.some((k) => k.id === was.kind.id) ? [was.kind, ...options.kinds] : options.kinds;

  const missing: IncidentAnswer[] = [
    !place.trim() && ("place" as const),
    !kind && ("kind" as const),
    !what.trim() && ("what" as const),
    !hurt && ("hurt" as const),
    hurt === "yes" && !injuries.trim() && ("injuries" as const),
    !sir.length && ("sir" as const),
  ].filter((x): x is IncidentAnswer => !!x);
  const stop = tried && missing.length > 0;
  const miss = (m: IncidentAnswer) => tried && missing.includes(m);
  const supervisor = options.supervisor?.name ?? null;

  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (missing.length) {
      setTried(true);
      setTries((n) => n + 1);
      return;
    }
    const data = new FormData(e.currentTarget);
    const [day, time] = [String(data.get("occurredOn") ?? ""), String(data.get("occurredTime") ?? "")];
    const body: IncidentInput = {
      occurredOn: day,
      occurredTime: time,
      place: place.trim(),
      kindId: kind!,
      clientId: clientId || null,
      staffIds: data.getAll("staffIds").map(String).filter(Boolean),
      whatHappened: what.trim(),
      injuries: hurt === "yes" ? injuries.trim() : "",
      actionTaken: did.trim(),
      sirAnswers: sir.filter((x): x is SirAnswer => x !== "none"),
    };
    start(async () => {
      const r = await sendIncident(was?.id ?? null, body);
      if ("error" in r) {
        setError(r.error);
        return;
      }
      const open = incidentsHref("waiting", { open: r.id });
      bar?.show({ title: was ? w.savedTitle : w.sentTitle, text: w.sentText(r.supervisor), href: open });
      // From 1280 px the report opens beside the list; on a smaller screen the list comes back with the bar.
      const wide = window.matchMedia("(min-width: 80rem)").matches;
      router.push(wide || was ? open : incidentsHref("waiting"));
    });
  }

  const footerSays = stop ? (missing.length > 1 ? w.missingN(missing.length) : w.answerFirst(w.answer[missing[0]!])) : w.seeIt(supervisor);
  const say = (
    <p aria-live="polite" className={`text-sm ${stop ? "font-semibold text-error" : "text-secondary"}`}>
      {footerSays}
    </p>
  );
  const button = (
    <Button type="submit" color="primary" size="lg" disabled={pending} className="w-full md:w-auto md:px-8">
      <Send aria-hidden />
      {pending ? (was ? w.saving : w.sending) : was ? w.save : w.send}
    </Button>
  );
  const row = (
    <>
      {error && (
        <Alert color="error" variant="soft" role="alert" className="py-2">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {say}
      {button}
    </>
  );

  return (
    <form onSubmit={send} noValidate className="flex flex-col">
      <Card className="@container">
        <CardBody className="gap-5">
          <div className="flex items-center justify-between gap-3 max-xl:hidden">
            <Heading level={2} size={4}>{was ? w.changeTitle : w.reportTitle}</Heading>
            <Button onClick={() => router.push(cancelHref)}>{w.cancel}</Button>
          </div>
          <Alert color="error" variant="soft">
            <PhoneCall aria-hidden />
            <AlertDescription>{w.danger}</AlertDescription>
          </Alert>
          <Field>
            <FieldLabel className="font-semibold">{w.client}</FieldLabel>
            <FieldControl render={<NativeSelect />} name="clientId" value={clientId} onChange={(e) => setClientId(e.currentTarget.value)}>
              <option value="">{w.noClient}</option>
              {options.clients.map((c) => <option key={c.id} value={c.id}>{clientName(c)}</option>)}
            </FieldControl>
            {fromVisit && <FieldDescription>{w.fromVisit}</FieldDescription>}
          </Field>
          <div className="grid grid-cols-2 gap-4 @xl:grid-cols-[1fr_1fr_2fr]">
            <div className="flex flex-col gap-1.5">
              <Label id="incident-day-label" className="font-semibold">{w.day}</Label>
              <DateField mode="type" lang={lang} name="occurredOn" labelledBy="incident-day-label" max={options.now.day} defaultValue={was?.occurredAt.day ?? options.now.day} required />
            </div>
            <Field>
              <FieldLabel className="font-semibold">{w.time}</FieldLabel>
              <FieldControl render={<Input type="time" />} name="occurredTime" defaultValue={was?.occurredAt.time ?? options.now.time} required />
            </Field>
            <Field className="col-span-2 @xl:col-span-1" invalid={miss("place")}>
              <FieldLabel className="font-semibold">{w.place}</FieldLabel>
              <FieldControl render={<Input maxLength={INCIDENT_MAX.place} />} value={place} onChange={(e) => setPlace(e.currentTarget.value)} autoComplete="off" aria-describedby="incident-place-miss" />
              <Miss id="incident-place-miss" show={miss("place")}>{w.sayWhere}</Miss>
            </Field>
          </div>
          <Fieldset className="flex flex-col gap-2">
            <FieldsetLegend className="font-semibold">{w.kind}</FieldsetLegend>
            <OnePick label={w.kind} value={kind} choices={kinds.map((k) => ({ value: k.id, text: kindName(k, lang, terms) }))} onPick={setKind} />
            <Miss id="incident-kind-miss" show={miss("kind")}>{w.chooseOne}</Miss>
          </Fieldset>
          <Field invalid={miss("what")}>
            <FieldLabel className="font-semibold">{w.whatHappened}</FieldLabel>
            <FieldControl render={<Textarea rows={5} maxLength={INCIDENT_MAX.what} />} value={what} onChange={(e) => setWhat(e.currentTarget.value)} placeholder={w.whatHolder} aria-describedby="incident-what-miss" />
            <Miss id="incident-what-miss" show={miss("what")}>{w.sayWhat}</Miss>
          </Field>
          <Fieldset className="flex flex-col gap-2">
            <FieldsetLegend className="font-semibold">{w.hurt}</FieldsetLegend>
            <OnePick label={w.hurt} value={hurt} choices={[{ value: "no", text: w.no }, { value: "yes", text: w.yes }]} onPick={setHurt} />
            <Miss id="incident-hurt-miss" show={miss("hurt")}>{w.chooseOne}</Miss>
          </Fieldset>
          {hurt === "yes" && (
            <Field invalid={miss("injuries")}>
              <FieldLabel className="font-semibold">{w.injuries}</FieldLabel>
              <FieldControl render={<Textarea rows={2} maxLength={INCIDENT_MAX.injuries} />} value={injuries} onChange={(e) => setInjuries(e.currentTarget.value)} placeholder={w.injuriesHolder} aria-describedby="incident-injuries-miss" />
              <Miss id="incident-injuries-miss" show={miss("injuries")}>{w.writeInjury}</Miss>
            </Field>
          )}
          <Fieldset className="flex flex-col gap-2">
            <FieldsetLegend className="font-semibold">{w.sirQuestion}</FieldsetLegend>
            <span className="-mt-1 text-sm text-secondary">{w.sirHint}</span>
            <ManyPick label={w.sirQuestion} value={sir} choices={[...SIR_ANSWERS.map((a) => ({ value: a, text: terms.sirAnswer[a] })), { value: "none" as const, text: w.sirNone }]} onPick={pickSir} />
            <Miss id="incident-sir-miss" show={miss("sir")}>{w.chooseSir}</Miss>
            {flagged && (
              <Alert color="warning" variant="soft">
                <AlertTriangle aria-hidden />
                <AlertDescription>{w.sirNote}</AlertDescription>
              </Alert>
            )}
          </Fieldset>
          <Field>
            <FieldLabel className="font-semibold">{w.didLabel} <OptionalMark /></FieldLabel>
            <FieldControl render={<Textarea rows={2} maxLength={INCIDENT_MAX.actionTaken} />} value={did} onChange={(e) => setDid(e.currentTarget.value)} placeholder={w.didHolder} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="incident-staff" className="font-semibold">{w.staff} <OptionalMark /></Label>
            <MultiSelect id="incident-staff" name="staffIds" items={people} defaultValue={was?.staff.map((s) => s.id) ?? []} color="primary" emptyMessage={w.noMatch} placeholder={w.staffPick} />
          </div>
        </CardBody>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-base-300 px-6 py-3.5 max-lg:hidden [&>p]:mr-auto">{row}</div>
      </Card>
      <div className="lg:hidden">
        <ActionFooter>{row}</ActionFooter>
      </div>
    </form>
  );
}
