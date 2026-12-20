"use client";

import { useState } from "react";
import { Alert, AlertDescription, Button, Card, Field, FieldControl, FieldLabel, FieldStatus, NativeSelect, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import type { CrisisGoer, DirectoryPerson } from "@tendline/contracts";
import { dial } from "@tendline/ui/call-for-help";
import { Info, Phone } from "@tendline/ui/icons";
import { FormSheet } from "@/components/form-sheet";
import { useWords } from "@/components/lang";

export type Colleague = Pick<DirectoryPerson, "id" | "name" | "phone">;

function CallButton({ person }: { person: Colleague }) {
  const label = useWords().t.crisis.callPerson(person.name);
  if (!person.phone) return null;
  return (
    <a href={dial(person.phone)} aria-label={label} title={label} className="btn btn-square h-auto min-h-15 w-15 shrink-0">
      <Phone aria-hidden />
    </a>
  );
}

/**
 * CRISIS-04: who goes to the individual. The likely people first, each with a
 * call button, then anyone in the agency. It sets the call's follow-up to a
 * visit by that person; the app calls and tells nobody.
 */
export function SendSheet({ open, onClose, goers, staff, picked, onSend }: { open: boolean; onClose: () => void; goers: CrisisGoer[]; staff: Colleague[]; picked: string; onSend: (id: string) => void }) {
  const w = useWords().t.crisis;
  const [who, setWho] = useState(picked || (goers[0]?.id ?? ""));
  const [others, setOthers] = useState(!goers.length);
  const [asked, setAsked] = useState(false);
  const rest = staff.filter((s) => !goers.some((g) => g.id === s.id));
  const other = rest.find((s) => s.id === who);
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={w.sendTitle}
      typed={false}
      busy={false}
      save={
        <Button color="primary" size="lg" className="text-base max-md:w-full" onClick={() => (who ? onSend(who) : setAsked(true))}>
          {w.addVisit}
        </Button>
      }
    >
      <p className="text-secondary">{w.sendText}</p>
      {goers.length > 0 && (
        <RadioGroup aria-label={w.sendTitle} color="primary" value={who} onValueChange={setWho} className="flex flex-col gap-2">
          {goers.map((g) => (
            <div key={g.id} className="flex gap-2">
              <Card className={`min-w-0 flex-1 ${who === g.id ? "border-primary bg-primary/10" : ""}`}>
                <RadioOption value={g.id} className="min-h-15 w-full cursor-pointer px-3.5 py-1.5">
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold">{g.name}</span>
                    <span className="text-sm text-secondary">{w.why[g.why]}</span>
                  </span>
                </RadioOption>
              </Card>
              <CallButton person={g} />
            </div>
          ))}
        </RadioGroup>
      )}
      {others || other ? (
        <Field>
          <FieldLabel className={goers.length ? "font-semibold" : "sr-only"}>{goers.length ? w.chooseElse : w.chooseWho}</FieldLabel>
          <span className="flex gap-2">
            <FieldControl
              render={
                <NativeSelect size="lg" className="min-w-0 flex-1">
                  <option value="">{w.chooseWho}</option>
                  {rest.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </NativeSelect>
              }
              value={other?.id ?? ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWho(e.target.value)}
            />
            {other && <CallButton person={other} />}
          </span>
          {asked && !who && <FieldStatus status="error" attached={false}>{w.chooseWho}</FieldStatus>}
        </Field>
      ) : (
        <Button className="self-start" onClick={() => setOthers(true)}>{w.chooseElse}</Button>
      )}
      <Alert color="info" variant="soft">
        <Info aria-hidden />
        <AlertDescription>{w.sendNote}</AlertDescription>
      </Alert>
    </FormSheet>
  );
}
