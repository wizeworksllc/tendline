"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useDoneToast } from "@tendline/ui/alerts";
import { useActionState, useEffect, useRef, useState } from "react";
import { Button, Fieldset, FieldsetLegend, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { BREAK_GLASS_ACCESS, BREAK_GLASS_HOURS, OPERATOR_REASON_MIN, type TenantRef } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";
import { askFor } from "@/app/actions";
import { ChoiceField, TextAreaField, TextField } from "@/components/form-dialog";
import { initialFormState } from "@/lib/form-state";
import { missingAgency, shortReason } from "@/lib/requests";
import { guardAction } from "@tendline/ui/app-updated";

/** components.md: a choice row is at least 40 px tall, 44 px where the console is used by touch. */
const ROW = "min-h-10 max-lg:min-h-11";

const hours = (h: number) => (h === 1 ? "1 hour" : `${h} hours`);

/** TEN-10: who can approve, by name: "Lena Ochoa or Sam Ruiz must approve it." Past three, the rest are "another platform admin". */
function whoApproves(approvers: { name: string }[]): string {
  const names = approvers.map((a) => a.name);
  const shown = names.length > 3 ? [...names.slice(0, 2), "another platform admin"] : names;
  return `${new Intl.ListFormat("en", { type: "disjunction" }).format(shown)} must approve it.`;
}

/** TEN-10: support access to one agency, asked for with a reason and a time limit. A second operator approves it. */
export function RequestForm({ tenants, approvers, tenantId }: { tenants: TenantRef[]; approvers: { name: string }[]; tenantId: string | null }) {
  const [state, action, pending] = useActionState(guardAction(askFor), initialFormState);
  const form = useRef<HTMLFormElement>(null);
  const agency = useRef<HTMLSelectElement>(null);
  const [agencyError, setAgencyError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  // A sent request shows in "Open now"; the form starts clean for the next one.
  useEffect(() => {
    if (state.saved > 0) form.current?.reset();
  }, [state.saved]);
  // The agency starts unchosen, so nobody asks for the first one by mistake. The page checks the agency and the reason
  // itself (noValidate): each problem shows under its field, and the first one takes focus.
  const check = (e: React.FormEvent<HTMLFormElement>) => {
    const reason = e.currentTarget.elements.namedItem("reason") as HTMLTextAreaElement | null;
    const a = missingAgency(agency.current?.value ?? "");
    const r = shortReason(reason?.value ?? "", OPERATOR_REASON_MIN);
    setAgencyError(a);
    setReasonError(r);
    if (!a && !r) return;
    e.preventDefault();
    if (a) agency.current?.focus();
    else reason?.focus();
  };
  const v = state.values;
  const options = Object.fromEntries(tenants.map((x) => [x.id, x.name]));
  useDoneToast(state.saved > 0 && !state.error && !pending ? state : null, { title: "Sent", text: "It waits under Open now until a second operator answers." });

  return (
    <form ref={form} action={action} onSubmit={check} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="kind" value="break_glass" />
      <ChoiceField
        label={consoleWords.breakGlass.agency}
        name="tenantId"
        options={options}
        defaultValue={v?.tenantId ?? (tenantId && tenantId in options ? tenantId : "")}
        placeholder={consoleWords.breakGlass.chooseAgency}
        error={agencyError}
        selectRef={agency}
        onChange={(value) => value && setAgencyError(null)}
      />
      <Fieldset>
        <FieldsetLegend>Access</FieldsetLegend>
        <RadioGroup name="access" defaultValue={v?.access ?? "read"} orientation="horizontal" color="primary">
          {BREAK_GLASS_ACCESS.map((a) => (
            <RadioOption key={a} value={a} className={ROW}>{consoleWords.access[a]}</RadioOption>
          ))}
        </RadioGroup>
      </Fieldset>
      <Fieldset>
        <FieldsetLegend>For how long</FieldsetLegend>
        <RadioGroup name="hours" defaultValue={v?.hours ?? "1"} orientation="horizontal" color="primary">
          {BREAK_GLASS_HOURS.map((h) => (
            <RadioOption key={h} value={String(h)} className={ROW}>{hours(h)}</RadioOption>
          ))}
        </RadioGroup>
      </Fieldset>
      <TextField label="Support ticket" name="ticket" optional mono maxLength={40} defaultValue={v?.ticket} hint="For example SUP-118. The Owner sees it in the email." />
      <TextAreaField
        label="Why"
        name="reason"
        required
        maxLength={500}
        rows={3}
        defaultValue={v?.reason}
        error={reasonError}
        onChange={(value) => reasonError && !shortReason(value, OPERATOR_REASON_MIN) && setReasonError(null)}
        hint={`At least ${OPERATOR_REASON_MIN} characters. The agency's Owners read this word for word.`}
      />
      {state.error && <PageNote role="alert" color="error">{state.error}</PageNote>}
      {approvers.length ? (
        <p className="text-sm text-secondary">{whoApproves(approvers)}</p>
      ) : (
        <PageNote color="warning">No other platform admin can approve it yet. It waits until a second one is added.</PageNote>
      )}
      <div>
        <Button type="submit" color="primary" loading={pending} className="w-full sm:w-auto">Ask for approval</Button>
      </div>
    </form>
  );
}
