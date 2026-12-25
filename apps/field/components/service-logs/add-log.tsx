import { EmptyState } from "@wizeworks/silicaui-react";
import type { UnloggedVisits, VisitOptions } from "@tendline/contracts";
import { ClipboardList } from "@tendline/ui/icons";
import { FormModalBody } from "@tendline/ui/form-modal";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { serviceLogsHref, type AddLogStart } from "@/lib/service-logs";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { AddLogForm } from "./add-log-form";

/** VISIT-30 (D-146, D-152): Add service log in its modal, for one of the person's own visits. `asked` is what the address says to start from, ids only; one that is not on file is left out. */
export async function AddLog({ asked }: { asked: Record<string, string | undefined> }) {
  const [options, { visits }, today, { t }, signed] = await Promise.all([read<VisitOptions>("/visits/options"), read<UnloggedVisits>("/service-logs/unlogged"), readerToday(), getWords(), signedIn()]);
  const w = t.serviceLogs;
  const me = options.staff.find((s) => s.id === signed.id);
  const start: AddLogStart = {
    visit: visits.find((v) => v.id === asked.visit)?.id,
    client: options.clients.some((c) => c.id === asked.client) ? asked.client : undefined,
    center: asked.center,
    facility: options.facilities.some((x) => x.id === asked.facility) ? asked.facility : undefined,
  };
  return (
    <PageModal back={serviceLogsHref("all")} title={w.add} sub={w.addLede}>
      {me && (options.clients.length > 0 || visits.length > 0) ? (
        <AddLogForm options={options} unlogged={visits} staffId={me.id} start={start} today={today} />
      ) : (
        <FormModalBody>
          <EmptyState icon={<ClipboardList aria-hidden />} title={t.book.noClients} description={t.book.noClientsText} />
        </FormModalBody>
      )}
    </PageModal>
  );
}
