"use client";

import { PageNote } from "@tendline/ui/page-note";
import { AlertContent, AlertDescription, Fieldset, FieldsetLegend, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { VISIT_CHANGE_SCOPES, type VisitChangeScope } from "@tendline/contracts";
import { AlertTriangle } from "@tendline/ui/icons";
import { useWords } from "./lang";

/** SCHED-01: a cancel for this visit only, or it and its series' later visits. Only when later ones exist. */
export function ScopeField({ later, scope, onChange }: { later: number; scope: VisitChangeScope; onChange: (scope: VisitChangeScope) => void }) {
  const { t, terms } = useWords();
  const w = t.change;
  if (later === 0) return null;
  return (
    <Fieldset className="gap-2">
      <FieldsetLegend>{w.which}</FieldsetLegend>
      <RadioGroup value={scope} onValueChange={(x) => onChange(x as VisitChangeScope)} color="primary" className="flex flex-col gap-0 sm:flex-row sm:gap-page">
        {VISIT_CHANGE_SCOPES.map((s) => (
          <RadioOption key={s} value={s} className="min-h-11">{terms.visitChangeScope[s]}</RadioOption>
        ))}
      </RadioGroup>
      <input type="hidden" name="scope" value={scope} />
      <p className="text-sm text-secondary">{w.whichHint(later)}</p>
    </Fieldset>
  );
}

/** A refused save: the API's words say what to fix. */
export function Refused({ error }: { error: string }) {
  return (
    <PageNote color="error" role="alert" icon={<AlertTriangle aria-hidden />}>
      <AlertContent>
        <AlertDescription className="whitespace-pre-line">{error}</AlertDescription>
      </AlertContent>
    </PageNote>
  );
}
