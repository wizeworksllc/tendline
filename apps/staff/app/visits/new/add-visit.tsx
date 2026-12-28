import { notFound } from "next/navigation";
import type { UnloggedVisits } from "@tendline/contracts";
import { getServiceLogTemplates } from "@/app/settings/service-log-templates/data";
import { PageModal } from "@/components/page-modal";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { visitOptions } from "../data";
import { addVisitBack, visitFrom } from "../schedule-link";
import { AddVisitForm } from "./add-visit-form";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The booked visits whose time passed and nobody checked into. */
async function unlogged(): Promise<UnloggedVisits> {
  const res = await api("/service-logs/unlogged");
  if (!res.ok) throw new Error(`GET /service-logs/unlogged failed with ${res.status}`);
  return (await res.json()) as UnloggedVisits;
}

/**
 * D-169, VISIT-36: Add visit, one form in a modal, for a visit still to come or one that already happened. `asked` is
 * what the address says to start from, ids only; one that is not on file is left out. Only those who schedule.
 */
export async function AddVisit({ asked }: { asked: Record<string, string | undefined> }) {
  const [can, { t }, today] = await Promise.all([rights(), getWords(), readerToday()]);
  if (!can.schedule) notFound();
  const [options, { visits }, { templates }] = await Promise.all([visitOptions(), unlogged(), getServiceLogTemplates()]);
  const visit = visits.find((v) => v.id === asked.visit)?.id;
  const client = options.clients.some((c) => c.id === asked.client) || visits.some((v) => v.client.id === asked.client) ? asked.client : undefined;
  return (
    <PageModal back={addVisitBack({ client, from: visitFrom(asked.from) })} title={t.visits.page.add} size="wide">
      <AddVisitForm
        options={options}
        unlogged={visits}
        templates={templates}
        today={today}
        canEditTemplate={can.settings}
        back={addVisitBack({ client, from: visitFrom(asked.from) })}
        start={{
          kind: visit || asked.kind === "past" ? "past" : "book",
          visit,
          client,
          staff: options.staff.some((s) => s.id === asked.staff) ? asked.staff : undefined,
          center: asked.center,
          facility: options.facilities.some((x) => x.id === asked.facility) ? asked.facility : undefined,
          day: asked.day && DAY.test(asked.day) && asked.day > today ? asked.day : today,
        }}
      />
    </PageModal>
  );
}
