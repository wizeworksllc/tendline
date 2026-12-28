"use client";

import { useActionState, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Label, NativeSelect } from "@wizeworks/silicaui-react";
import type { VisitOptions } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { FormModalBody, FormModalFoot, useFormModal, useTypedForm } from "@tendline/ui/form-modal";
import { useKeepFields } from "@tendline/ui/keep-fields";
import { useWords } from "@/components/lang";
import { PickField } from "@/components/pick-field";
import { AskFirst, IndividualTimes, PlaceFields, Refused, RepeatFields, WhenFields } from "@/components/visit-booking";
import { bookVisits } from "@/app/visits/actions";

/**
 * SCHED-06: book one of the person's own visits, or a weekly series of them.
 * The individual first: the visit bills against one of their open authorizations.
 * D-152: who, when and where, then Cancel and Book visit at the foot. `choice`: whether it is still to come (D-169).
 */
export function BookForm({ choice, options, staffId, day, today, client, setClient, facility }: { choice: ReactNode; options: VisitOptions; staffId: string; day: string; today: string; client: string; setClient: (id: string) => void; /** A community partner the visit is at. */ facility: string | undefined }) {
  const { t, f } = useWords();
  const w = t.book;
  const id = useId();
  const [state, send, pending] = useActionState(guardAction(bookVisits), null);
  const form = useRef<HTMLFormElement>(null);
  useKeepFields(form);
  const { leave } = useFormModal(useTypedForm(form));
  const [auth, setAuth] = useState("");
  const [repeat, setRepeat] = useState(false);
  const items = useMemo(() => options.clients.map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}${c.uci ? ` · UCI ${c.uci}` : ""}` })), [options.clients]);
  const chosen = options.clients.find((c) => c.id === client);
  const auths = chosen?.authorizations ?? [];
  const authValue = auths.some((a) => a.id === auth) ? auth : auths.length === 1 ? auths[0]!.id : "";
  const picked = auths.find((a) => a.id === authValue);
  const own = facility ?? chosen?.facilityId ?? null;

  return (
    <form ref={form} action={send} className="flex min-h-0 flex-auto flex-col">
      <input type="hidden" name="staffId" value={staffId} />
      <FormModalBody>
        {choice}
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
              size="md"
            />
            <input type="hidden" name="clientId" value={client} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-auth`}>{w.service}</Label>
            <NativeSelect id={`${id}-auth`} name="authorizationId" value={authValue} onChange={(e) => setAuth(e.target.value)} disabled={!chosen} required aria-describedby={picked ? `${id}-auth-facts` : undefined}>
              {auths.length !== 1 && <option value="">{chosen ? w.chooseService : w.chooseClientFirst}</option>}
              {auths.map((a) => (
                <option key={a.id} value={a.id}>{w.authOption(a.serviceName, a.number)}</option>
              ))}
            </NativeSelect>
            {picked && (
              <p id={`${id}-auth-facts`} className="text-sm text-secondary">
                {w.authFacts(f.date(picked.endDate), f.units(picked.unitsLeft, picked.unit))}
              </p>
            )}
          </div>
        {chosen && <IndividualTimes windows={chosen.times} zone={options.timesZone} />}
        <WhenFields day={day} start="09:00" end="10:00" dayLabel={repeat ? w.firstDay : w.date} min={today} />
        <RepeatFields day={day} min={today} on={repeat} onChange={setRepeat} />
        <PlaceFields key={client} facilities={options.facilities} location={own ? "facility" : "home"} facilityId={own ?? ""} noHome={chosen?.homeOnFile === false} zone={options.timesZone} />
      {state?.error && <Refused error={state.error} />}
      {state?.warning && <AskFirst key={state.sent} warning={state.warning} title={w.checkFirst} label={w.acknowledge} />}
      </FormModalBody>
      <FormModalFoot>
        <Button type="button" onClick={leave}>{t.cancel}</Button>
        <Button type="submit" color="primary" disabled={pending}>
          {pending ? w.saving : repeat ? w.saveMany : w.save}
        </Button>
      </FormModalFoot>
    </form>
  );
}
