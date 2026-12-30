import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { roleCan } from "@tendline/contracts";
import { RecordLogs, type Asked } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { getClient } from "../../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.approvals.title };
}

/** CLIENT-01, D-161: every service log of one individual. Coming visits are on Overview. VISIT-01: the visits as a spreadsheet. */
export default async function ClientLogsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, can, user, { t, f }] = await Promise.all([params, searchParams, rights(), currentUser(), getWords()]);
  const client = await getClient(id);
  if (!client || client.crisisOnly || !can.see.visits) notFound();
  const open = client.authorizations.filter((a) => a.status !== "ended");
  const usedOf = open.length === 1 ? t.clients.record.unitsUsedOf(String(open[0]!.unitsUsed), f.units(open[0]!.unitsAuthorized, open[0]!.service.unit)) : undefined;
  // D-177: units for each month are this month's.
  const used = usedOf && open[0]!.unitsPeriod === "month" ? t.shared.thisMonth(usedOf) : usedOf;
  return (
    <RecordLogs
      scope={{ of: "client", id }}
      base={`/individuals/${id}/service-logs`}
      asked={asked}
      {...(used ? { sub: used } : {})}
      exportHref={roleCan(user?.roles ?? [], "dashboards", "read") ? `/visits/export?client=${encodeURIComponent(id)}` : null}
    />
  );
}
