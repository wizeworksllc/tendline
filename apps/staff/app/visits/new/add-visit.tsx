import { notFound } from "next/navigation";
import { visitFormWords } from "@tendline/i18n";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { readerNow } from "@/lib/zone";
import { visitOptions } from "../data";
import { EditVisit } from "../edit-visit";
import { addVisitBack, visitFrom } from "../schedule-link";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * VISIT-37 (D-170): Add visit, one form in a modal, for a visit still to come or one that is over. `asked` is what the
 * address says to start from, ids only; one that is not on file is left out. Only those who schedule.
 */
export async function AddVisit({ asked }: { asked: Record<string, string | undefined> }) {
  const [can, { lang }, now] = await Promise.all([rights(), getWords(), readerNow()]);
  if (!can.schedule) notFound();
  const all = await visitOptions();
  // From a Regional Center: only its individuals and services.
  const options = asked.center
    ? { ...all, clients: all.clients.map((c) => ({ ...c, authorizations: c.authorizations.filter((a) => a.regionalCenterId === asked.center) })).filter((c) => c.authorizations.length) }
    : all;
  const client = options.clients.some((c) => c.id === asked.client) ? asked.client : undefined;
  return (
    <PageModal back={addVisitBack({ client, from: visitFrom(asked.from) })} title={visitFormWords(lang).add} size="wide" fill>
      <EditVisit
        options={options}
        visit={null}
        now={now}
        canEditTemplate={can.settings}
        start={{
          client,
          staff: options.staff.some((s) => s.id === asked.staff) ? asked.staff : undefined,
          facility: options.facilities.some((x) => x.id === asked.facility) ? asked.facility : undefined,
          day: asked.day && DAY.test(asked.day) ? asked.day : undefined,
        }}
      />
    </PageModal>
  );
}
