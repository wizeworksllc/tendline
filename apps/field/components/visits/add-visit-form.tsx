"use client";

import { useId, useState } from "react";
import { CardBody, EmptyState, Fieldset, FieldsetLegend, SelectableCard } from "@wizeworks/silicaui-react";
import type { UnloggedVisit, VisitOptions } from "@tendline/contracts";
import { FormModalBody } from "@tendline/ui/form-modal";
import { CalendarDays, Circle, CircleDot } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import type { AddVisitStart } from "@/lib/visits";
import { BookForm } from "./book-form";
import { PastForm } from "./past-form";

/**
 * D-169: Add visit, one form: the first choice says whether the visit is still to come or already happened. The
 * individual stays when the choice changes. options: only who and what the page it was pressed on is about.
 */
export function AddVisitForm({ options, unlogged, staffId, start, day, today }: { options: VisitOptions; unlogged: UnloggedVisit[]; staffId: string; start: AddVisitStart; /** The day to book. */ day: string; today: string }) {
  const { t } = useWords();
  const w = t.book;
  const name = useId();
  const [past, setPast] = useState(start.past === "1");
  const [client, setClient] = useState(unlogged.find((v) => v.id === start.visit)?.client.id ?? start.client ?? "");
  const card = (on: boolean, value: boolean, title: string, text: string) => (
    <SelectableCard name={name} value={title} checked={on} onChange={() => setPast(value)}>
      <CardBody className="h-full flex-row items-start gap-2.5">
        {on ? <CircleDot aria-hidden className="mt-1 size-4 shrink-0 text-primary" /> : <Circle aria-hidden className="mt-1 size-4 shrink-0 text-secondary" />}
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold">{title}</span>
          <span className="text-sm text-secondary">{text}</span>
        </span>
      </CardBody>
    </SelectableCard>
  );
  const choice = (
    <Fieldset>
      <FieldsetLegend className="sr-only">{w.kind}</FieldsetLegend>
      <div className="grid grid-cols-2 gap-3">
        {card(!past, false, w.ahead, w.aheadText)}
        {card(past, true, w.past, w.pastText)}
      </div>
    </Fieldset>
  );
  if (past) return <PastForm choice={choice} client={client} setClient={setClient} options={options} unlogged={unlogged} staffId={staffId} start={start} today={today} />;
  if (options.clients.length === 0) {
    return (
      <FormModalBody>
        {choice}
        <EmptyState icon={<CalendarDays aria-hidden />} title={w.noClients} description={w.noClientsText} />
      </FormModalBody>
    );
  }
  return <BookForm choice={choice} client={client} setClient={setClient} options={options} staffId={staffId} day={day} today={today} facility={start.facility} />;
}
