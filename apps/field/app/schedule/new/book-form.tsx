"use client";

import Link from "next/link";
import { useActionState, useId, useMemo, useRef, useState } from "react";
import { Button, Label, NativeSelect } from "@wizeworks/silicaui-react";
import type { VisitOptions } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { useKeepFields } from "@tendline/ui/keep-fields";
import { useWords } from "@/components/lang";
import { PickField } from "@/components/pick-field";
import { FieldPair, FormActions, FormSection } from "@/components/record-parts";
import { AskFirst, IndividualTimes, PlaceFields, Refused, RepeatFields, WhenFields } from "@/components/visit-booking";
import { bookVisits } from "../actions";

/**
 * SCHED-06: book one of the person's own visits, or a weekly series of them.
 * The individual first: the visit bills against one of their open authorizations.
 * D-131: who, when and where, then Cancel and Book visit at the foot.
 */
export function BookForm({ options, staffId, day, today, clientId, back }: { options: VisitOptions; staffId: string; day: string; today: string; clientId: string; back: string }) {
  const { t, f } = useWords();
  const w = t.book;
  const id = useId();
  const [state, send, pending] = useActionState(guardAction(bookVisits), null);
  const form = useRef<HTMLFormElement>(null);
  useKeepFields(form);
  const [client, setClient] = useState(clientId);
  const [auth, setAuth] = useState("");
  const [repeat, setRepeat] = useState(false);
  const items = useMemo(() => options.clients.map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}${c.uci ? ` · UCI ${c.uci}` : ""}` })), [options.clients]);
  const chosen = options.clients.find((c) => c.id === client);
  const auths = chosen?.authorizations ?? [];
  const authValue = auths.some((a) => a.id === auth) ? auth : auths.length === 1 ? auths[0]!.id : "";
  // VISIT-04: with no note template for the service, the person arrives and can't write the note.
  const picked = auths.find((a) => a.id === authValue);
  const noForm = picked && !picked.noteForm ? picked : undefined;
  const own = chosen?.facilityId ?? null;

  return (
    <form ref={form} action={send} className="flex flex-col gap-page">
      <input type="hidden" name="staffId" value={staffId} />
      <FormSection id={`${id}-who`} title={w.who}>
        <FieldPair>
          <div>
            <PickField
              label={w.client}
              items={items}
              value={client}
              onPick={(next) => {
                setClient(next);
                setAuth("");
              }}
              placeholder={w.clientPlaceholder}
              empty={w.clientEmpty}
            />
            <input type="hidden" name="clientId" value={client} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-auth`} className="font-semibold">{w.authorization}</Label>
            <NativeSelect id={`${id}-auth`} name="authorizationId" size="lg" value={authValue} onChange={(e) => setAuth(e.target.value)} disabled={!chosen} required aria-describedby={picked ? `${id}-auth-facts` : undefined}>
              {auths.length !== 1 && <option value="">{chosen ? w.chooseAuthorization : w.chooseClientFirst}</option>}
              {auths.map((a) => (
                <option key={a.id} value={a.id}>{w.authOption(a.serviceName, a.number)}</option>
              ))}
            </NativeSelect>
            {picked && (
              <p id={`${id}-auth-facts`} className="text-sm text-secondary">
                {w.authFacts(f.date(picked.endDate), f.units(picked.unitsLeft, picked.unit))}
                {noForm && <span className="block text-warning">{w.noNoteForm(noForm.serviceName)}</span>}
              </p>
            )}
          </div>
        </FieldPair>
      </FormSection>
      <FormSection id={`${id}-when`} title={w.when}>
        {chosen && <IndividualTimes windows={chosen.times} zone={options.timesZone} />}
        <WhenFields day={day} start="09:00" end="10:00" dayLabel={repeat ? w.firstDay : w.date} min={today} />
        <RepeatFields day={day} min={today} on={repeat} onChange={setRepeat} />
      </FormSection>
      <FormSection id={`${id}-where`} title={w.where}>
        <PlaceFields key={client} facilities={options.facilities} location={own ? "facility" : "home"} facilityId={own ?? ""} noHome={chosen?.homeOnFile === false} zone={options.timesZone} />
      </FormSection>
      {state?.error && <Refused error={state.error} />}
      {state?.warning && <AskFirst key={state.sent} warning={state.warning} title={w.checkFirst} label={w.acknowledge} />}
      <FormActions>
        <Link href={back} className="btn">{t.cancel}</Link>
        <Button type="submit" color="primary" disabled={pending}>
          {pending ? w.saving : w.save}
        </Button>
      </FormActions>
    </form>
  );
}
