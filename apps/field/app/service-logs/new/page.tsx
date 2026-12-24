import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import type { UnloggedVisits, VisitOptions } from "@tendline/contracts";
import { ClipboardList } from "@tendline/ui/icons";
import { FormColumn, FormPage } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { AddLogForm } from "./add-log-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.serviceLogs.add };
}

/** VISIT-30 (D-146): a service log for one of the person's own visits that nobody checked into. ?visit= starts on a booked one. */
export default async function AddServiceLogPage({ searchParams }: { searchParams: Promise<{ visit?: string }> }) {
  const [q, options, { visits }, today, { t }, signed] = await Promise.all([searchParams, read<VisitOptions>("/visits/options"), read<UnloggedVisits>("/service-logs/unlogged"), readerToday(), getWords(), signedIn()]);
  const w = t.serviceLogs;
  const me = options.staff.find((s) => s.id === signed.id);
  return (
    <FormPage crumbs={[{ label: w.title, href: "/service-logs" }, { label: w.add }]} title={w.add} lede={w.addLede}>
      <FormColumn>
        {me && (options.clients.length > 0 || visits.length > 0) ? (
          <AddLogForm options={options} unlogged={visits} staffId={me.id} first={visits.find((v) => v.id === q.visit)?.id ?? visits[0]?.id ?? null} today={today} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<ClipboardList aria-hidden />} title={t.book.noClients} description={t.book.noClientsText} />
            </CardBody>
          </Card>
        )}
      </FormColumn>
    </FormPage>
  );
}
