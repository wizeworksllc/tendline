"use client";

import { useState } from "react";
import { Button, Card, CardBody, Field, FieldControl, FieldDescription, FieldLabel, Fieldset, FieldsetLegend, Heading, Input, List, ListRow, MetadataItem, MetadataList, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { CRISIS_OUTCOMES, FOLLOW_UP_KINDS } from "@tendline/contracts";
import { clockTime } from "@tendline/ui/crisis-frame";
import { DateField } from "@tendline/ui/date-field";
import { CircleCheck } from "@tendline/ui/icons";
import { CardHead } from "@/components/card-head";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { callMinutes } from "@/lib/crisis-call";
import { CallerPick, ConcernPick, OnePick, type Caller, type CallProps } from "./picks";
import type { Colleague } from "./send-sheet";

/** How it ended, and what happened: what was typed on the call, to finish. `steps`: the titles of the plan's steps, in order. */
export function SaveFields({ call, set, steps, staff, me }: CallProps & { steps: string[]; staff: Colleague[]; me: string }) {
  const { lang, t, terms } = useWords();
  const w = t.crisis;
  const tried = steps.filter((x) => x in call.tried);
  return (
    <>
      <Card>
        <CardBody>
          <Fieldset data-ask="outcome" className="gap-2">
            <FieldsetLegend className="mb-2">{w.howEnded}</FieldsetLegend>
            <OnePick
              label={w.howEnded}
              value={call.outcome}
              choices={CRISIS_OUTCOMES.map((o) => ({ value: o, text: terms.crisisOutcome[o] }))}
              onPick={(outcome) => set({ outcome, ...(outcome === "emergency" ? {} : { emergencyCalledAt: null }) })}
            />
          </Fieldset>
        </CardBody>
      </Card>
      <Card>
        <CardBody className="gap-5">
          <Field data-ask="situation">
            <FieldLabel className="font-semibold">{w.whatHappened}</FieldLabel>
            <FieldControl
              render={<Textarea rows={4} maxLength={2000} placeholder={w.whatHappenedHint} />}
              value={call.situation}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ situation: e.target.value })}
            />
            <FieldDescription>{w.whatHappenedNote}</FieldDescription>
          </Field>
          {tried.length > 0 && (
            <div className="flex flex-col gap-1">
              <Heading level={3} size={6} id="steps-tried">{w.stepsTried}</Heading>
              <List aria-labelledby="steps-tried">
                {tried.map((x) => (
                  <ListRow key={x} className="min-h-10 items-center gap-2.5 px-0 py-1.5">
                    <CircleCheck aria-hidden className="size-4.5 shrink-0 text-success" />
                    <span className="min-w-0 flex-1">{x}</span>
                    <span className="shrink-0 text-sm text-secondary tabular-nums">{clockTime(call.tried[x]!, lang)}</span>
                  </ListRow>
                ))}
              </List>
            </div>
          )}
          <Field>
            <FieldLabel className="font-semibold">
              {w.whatElse} <OptionalMark />
            </FieldLabel>
            <FieldControl
              render={<Textarea rows={2} maxLength={2000} placeholder={w.whatElseHint} />}
              value={call.actions}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ actions: e.target.value })}
            />
          </Field>
        </CardBody>
      </Card>
      <Card>
        <CardBody className="gap-5">
          <Fieldset className="gap-2">
            <FieldsetLegend className="mb-2">{w.nextStep}</FieldsetLegend>
            <OnePick label={w.nextStep} value={call.followUp} choices={FOLLOW_UP_KINDS.map((k) => ({ value: k, text: terms.followUpKind[k] }))} onPick={(followUp) => set({ followUp })} />
          </Fieldset>
          {call.followUp !== "none" && (
            <>
              <Field data-ask="followUpStaffId">
                <FieldLabel className="font-semibold">{call.followUp === "visit" ? w.whoVisits : w.whoDoesIt}</FieldLabel>
                <FieldControl
                  render={
                    <NativeSelect size="lg">
                      <option value="">{w.chooseWho}</option>
                      {staff.map((s) => (
                        <option key={s.id} value={s.id}>{s.id === me ? w.youNamed(s.name) : s.name}</option>
                      ))}
                    </NativeSelect>
                  }
                  value={call.doer}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ doer: e.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel className="font-semibold">
                  {w.note} <OptionalMark />
                </FieldLabel>
                <FieldControl
                  render={<Input size="lg" maxLength={500} placeholder={call.followUp === "visit" ? w.visitNoteHint : w.taskNoteHint} />}
                  value={call.followUpNote}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ followUpNote: e.target.value })}
                />
              </Field>
            </>
          )}
        </CardBody>
      </Card>
    </>
  );
}

/**
 * The rest of the record, filled in from the call. "Change" opens it here, so a
 * wrong pick or a wrong time needs no way back. `open`: an answer it holds is missing.
 */
export function FactsCard({ call, set, callers, person, today, now, open }: CallProps & { callers: Caller[]; person: string; today: string; now: number; open: boolean }) {
  const { lang, t, f, terms } = useWords();
  const w = t.crisis;
  // Once open it stays open until "Done": a first answer must not fold the rest away.
  const [editing, setEditing] = useState(open);
  const minutes = callMinutes(call, now);
  return (
    <Card>
      <CardBody className="gap-3">
        <CardHead title={w.theCall}>
          <Button size="sm" aria-expanded={editing} onClick={() => setEditing((x) => !x)}>{editing ? w.done : w.change}</Button>
        </CardHead>
        {editing ? (
          <div className="flex flex-col gap-5">
            <CallerPick call={call} set={set} callers={callers} />
            <ConcernPick call={call} set={set} />
            <Field>
              <FieldLabel id="call-day" className="font-semibold">{w.date}</FieldLabel>
              <DateField mode="type" lang={lang} labelledBy="call-day" max={today} value={call.when.day} onValueChange={(day) => day && set({ when: { ...call.when, day } })} />
            </Field>
            <Field>
              <FieldLabel className="font-semibold">{w.time}</FieldLabel>
              <FieldControl
                render={<Input type="time" />}
                value={call.when.time}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => e.target.value && set({ when: { ...call.when, time: e.target.value } })}
              />
            </Field>
            <Field data-ask="minutes">
              <FieldLabel className="font-semibold">{w.lengthMinutes}</FieldLabel>
              <FieldControl
                render={<Input inputMode="numeric" maxLength={3} className="w-28 tabular-nums" />}
                value={call.minutes ?? String(minutes)}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ minutes: e.target.value, leftOpen: false })}
              />
              {call.minutes === null && <FieldDescription>{call.phoneCall?.seconds ? w.fromPhoneLine : w.fromTimer}</FieldDescription>}
            </Field>
          </div>
        ) : (
          <MetadataList className="grid-cols-[max-content_1fr] gap-x-5 [&_.metadata-list-value]:text-start">
            <MetadataItem label={w.facts.person}>{person}</MetadataItem>
            <MetadataItem label={w.facts.caller}>{call.caller.trim() || w.notPicked}</MetadataItem>
            <MetadataItem label={w.facts.kind}>{call.concerns.map((k) => terms.crisisConcern[k]).join(", ") || w.notPicked}</MetadataItem>
            <MetadataItem label={w.facts.started}>{f.label(f.dayTime(call.when, today))}</MetadataItem>
            <MetadataItem label={w.facts.length}>{minutes === null ? call.minutes : f.duration(minutes)}</MetadataItem>
          </MetadataList>
        )}
      </CardBody>
    </Card>
  );
}
