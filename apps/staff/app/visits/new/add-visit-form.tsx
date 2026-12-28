"use client";

import { useId, useState } from "react";
import { CardBody, Fieldset, FieldsetLegend, SelectableCard } from "@wizeworks/silicaui-react";
import type { ServiceLogTemplate, UnloggedVisit, VisitOptions } from "@tendline/contracts";
import { Circle, CircleDot } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import type { AddLogStart } from "@/lib/service-logs";
import { BookVisitForm } from "../dialogs";
import { VISIT_KINDS, type VisitKind } from "../schedule-link";
import { PastVisitForm } from "./past-visit-form";

/**
 * D-169, VISIT-36: one form to add a visit. The first question is whether it is still to come or already happened; the
 * boxes under it follow. The individual and the consultant stay when the answer changes.
 */
export function AddVisitForm({ options, unlogged, templates, start, today, canEditTemplate, back }: { options: VisitOptions; unlogged: UnloggedVisit[]; templates: ServiceLogTemplate[]; start: AddLogStart & { kind: VisitKind; day: string }; today: string; canEditTemplate: boolean; back: string }) {
  const w = useWords().t.visits.page.form;
  const name = useId();
  const [kind, setKind] = useState(start.kind);
  const [who, setWho] = useState<{ client: string; staff: string }>({ client: start.client ?? "", staff: start.staff ?? "" });
  const says = { book: [w.book, w.bookText], past: [w.past, w.pastText] } as const;
  const choice = (
    <Fieldset>
      <FieldsetLegend className="sr-only">{w.which}</FieldsetLegend>
      <div className="grid grid-cols-2 gap-3">
        {VISIT_KINDS.map((k) => (
          <SelectableCard key={k} name={name} value={k} checked={kind === k} onChange={() => setKind(k)} className="w-full">
            <CardBody className="flex-row items-start gap-2.5 px-3.5 py-3">
              {kind === k ? <CircleDot aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" /> : <Circle aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />}
              <span className="flex min-w-0 flex-col">
                <span className="font-medium">{says[k][0]}</span>
                <span className="text-sm text-secondary">{says[k][1]}</span>
              </span>
            </CardBody>
          </SelectableCard>
        ))}
      </div>
    </Fieldset>
  );
  const from = { ...start, client: who.client || undefined, staff: who.staff || undefined };
  return kind === "book" ? (
    <BookVisitForm options={options} start={from} day={start.day} back={back} onWho={setWho} choice={choice} />
  ) : (
    <PastVisitForm options={options} unlogged={unlogged} templates={templates} start={from} today={today} canEditTemplate={canEditTemplate} onWho={setWho} choice={choice} />
  );
}
