import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@wizeworks/silicaui-react";
import type { UsageDetail } from "@tendline/contracts";
import { usageWords } from "@tendline/i18n";
import { ClipboardList } from "@tendline/ui/icons";
import { SidePanelBody, SidePanelFoot } from "@tendline/ui/side-panel";
import { UsageBadge, UsageFacts } from "@tendline/ui/usage";
import { ViewPanel } from "@/components/view-panel";
import { api } from "@/lib/api";
import { fullName } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { openUsageHref, usageListHref } from "@/lib/usage";
import { scheduleHref } from "@/app/visits/schedule-link";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.approvals.title };
}

/** VISIT-31, D-152: one person's authorization, month by month, beside the Usage view. */
export default async function UsagePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string }> }) {
  const [{ id }, { month }] = await Promise.all([params, searchParams]);
  const [res, { lang, f }, can] = await Promise.all([api(`/usage/${encodeURIComponent(id)}${month ? `?${new URLSearchParams({ month })}` : ""}`), getWords(), rights()]);
  const w = usageWords(lang);
  const path = openUsageHref(id, "").split("?")[0]!;
  if (res.status === 404) {
    return (
      <ViewPanel path={path} back={usageListHref(month)} title={w.notFound}>
        <SidePanelBody>
          <EmptyState icon={<ClipboardList aria-hidden />} title={w.notFound} description={w.notFoundText} />
        </SidePanelBody>
      </ViewPanel>
    );
  }
  if (!res.ok) throw new Error(`GET /usage/:id failed with ${res.status}`);
  const usage = (await res.json()) as UsageDetail;
  const { row, authorization: a } = usage;
  return (
    <ViewPanel
      key={id}
      path={path}
      back={usageListHref(month)}
      title={<Link href={`/individuals/${row.client.id}`} className="link link-hover">{fullName(row.client)}</Link>}
      badge={<UsageBadge result={row.result} gap={row.gap} words={w} f={f} />}
      sub={`${row.service.name} (${row.service.code}), ${f.date(a.startDate)} – ${f.date(a.endDate)}`}
    >
      <SidePanelBody>
        <UsageFacts usage={usage} words={w} f={f} />
      </SidePanelBody>
      {can.schedule && (
        <SidePanelFoot>
          <Link href={scheduleHref({ client: row.client.id })} scroll={false} className="btn btn-primary">{w.book}</Link>
        </SidePanelFoot>
      )}
    </ViewPanel>
  );
}
