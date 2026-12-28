import { EmptyState } from "@wizeworks/silicaui-react";
import type { VisitOptions } from "@tendline/contracts";
import { visitFormWords } from "@tendline/i18n";
import { FormModalBody } from "@tendline/ui/form-modal";
import { CalendarDays } from "@tendline/ui/icons";
import { PageModal } from "@/components/page-modal";
import { EditVisit } from "@/components/visits/edit-visit";
import { dayParam } from "@/lib/days";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { signedIn } from "@/lib/session";
import { visitsHref } from "@/lib/visits";
import { readerNow } from "@/lib/zone";

export async function generateMetadata() {
  return { title: visitFormWords((await getWords()).lang).add };
}

/**
 * VISIT-37 (D-170), SCHED-06 (D-126), VISIT-30: the person adds their own visits, one at a time or weekly (SCHED-01),
 * still to come or over. D-152: a modal over the page it was pressed on. The address says what that page knows
 * (`AddVisitStart`), ids and days only; one that is not on file is left out.
 */
export default async function AddVisitPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [asked, options, now, { t, lang }, signed] = await Promise.all([searchParams, read<VisitOptions>("/visits/options"), readerNow(), getWords(), signedIn()]);
  // Only someone who delivers visits (a consultant or BCBA) is booked.
  const me = options.staff.find((s) => s.id === signed.id);
  const clients = options.clients
    .map((c) => ({ ...c, authorizations: c.authorizations.filter((a) => !asked.center || a.regionalCenterId === asked.center) }))
    .filter((c) => c.authorizations.length > 0);
  return (
    <PageModal back={visitsHref("all")} title={visitFormWords(lang).add} size="wide" fill>
      {me && options.clients.length > 0 ? (
        <EditVisit
          options={{ ...options, clients }}
          visit={null}
          self={me.id}
          now={{ day: now.slice(0, 10), time: now.slice(11) }}
          start={{
            client: clients.some((c) => c.id === asked.client) ? asked.client : undefined,
            facility: options.facilities.some((x) => x.id === asked.facility) ? asked.facility : undefined,
            day: dayParam(asked.on) ?? undefined,
          }}
        />
      ) : (
        <FormModalBody>
          <EmptyState icon={<CalendarDays aria-hidden />} title={t.book.noClients} description={t.book.noClientsText} />
        </FormModalBody>
      )}
    </PageModal>
  );
}
