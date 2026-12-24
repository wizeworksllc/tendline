import { EmptyState } from "@wizeworks/silicaui-react";
import type { UnloggedVisits, VisitOptions } from "@tendline/contracts";
import { ClipboardList } from "@tendline/ui/icons";
import { SidePanelBody } from "@tendline/ui/side-panel";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import type { AddLogStart } from "@/lib/service-logs";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { AddLogForm } from "./add-log-form";
import { LogPanel } from "./log-panel";

/** VISIT-30 (D-146, D-148): Add service log in its panel, for one of the person's own visits. `asked` is what the address says to start from, ids only; one that is not on file is left out. */
export async function AddLog({ asked, back }: { asked: Record<string, string | undefined>; back: string | null }) {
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
    <LogPanel back={back} title={w.add} sub={w.addLede}>
      {me && (options.clients.length > 0 || visits.length > 0) ? (
        <AddLogForm options={options} unlogged={visits} staffId={me.id} start={start} today={today} listed={back !== null} />
      ) : (
        <SidePanelBody>
          <EmptyState icon={<ClipboardList aria-hidden />} title={t.book.noClients} description={t.book.noClientsText} />
        </SidePanelBody>
      )}
    </LogPanel>
  );
}
