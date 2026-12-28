import { EmptyState } from "@wizeworks/silicaui-react";
import type { UnloggedVisits, VisitOptions } from "@tendline/contracts";
import { FormModalBody } from "@tendline/ui/form-modal";
import { CalendarDays } from "@tendline/ui/icons";
import { PageModal } from "@/components/page-modal";
import { AddVisitForm } from "@/components/visits/add-visit-form";
import { dayParam } from "@/lib/days";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { signedIn } from "@/lib/session";
import { visitsHref, type AddVisitStart } from "@/lib/visits";
import { readerToday } from "@/lib/zone";

export async function generateMetadata() {
  return { title: (await getWords()).t.book.title };
}

/**
 * D-169, SCHED-06 (D-126), VISIT-30: the person books their own visits, one at a time or weekly (SCHED-01), or types in
 * one that already happened. D-152: a modal over the page it was pressed on. The address says what that page knows
 * (`AddVisitStart`), ids and days only; one that is not on file is left out.
 */
export default async function AddVisitPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [asked, options, { visits }, today, { t }, signed] = await Promise.all([searchParams, read<VisitOptions>("/visits/options"), read<UnloggedVisits>("/service-logs/unlogged"), readerToday(), getWords(), signedIn()]);
  const w = t.book;
  // Only someone who delivers visits (a consultant or BCBA) is booked.
  const me = options.staff.find((s) => s.id === signed.id);
  const visit = visits.find((v) => v.id === asked.visit)?.id;
  const start: AddVisitStart = {
    visit,
    client: options.clients.some((c) => c.id === asked.client) ? asked.client : undefined,
    center: asked.center,
    facility: options.facilities.some((x) => x.id === asked.facility) ? asked.facility : undefined,
    past: visit || asked.past === "1" ? "1" : undefined,
  };
  const on = dayParam(asked.on);
  const clients = options.clients
    .map((c) => ({ ...c, authorizations: c.authorizations.filter((a) => !start.center || a.regionalCenterId === start.center) }))
    .filter((c) => c.authorizations.length > 0);
  return (
    <PageModal back={visitsHref("all")} title={w.title}>
      {me && (options.clients.length > 0 || visits.length > 0) ? (
        <AddVisitForm options={{ ...options, clients }} unlogged={visits} staffId={me.id} start={start} day={on && on >= today ? on : today} today={today} />
      ) : (
        <FormModalBody>
          <EmptyState icon={<CalendarDays aria-hidden />} title={w.noClients} description={w.noClientsText} />
        </FormModalBody>
      )}
    </PageModal>
  );
}
