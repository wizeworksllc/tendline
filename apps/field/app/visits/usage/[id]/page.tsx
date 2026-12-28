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
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { addVisitHref } from "@/lib/visits";
import { openUsageHref, usageListHref } from "@/lib/usage";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.schedule.title };
}

/** VISIT-31, D-152: one person's authorization, month by month, beside the Usage view. */
export default async function UsagePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string }> }) {
  const [{ id }, { month }] = await Promise.all([params, searchParams]);
  const [res, { lang, f }] = await Promise.all([api(`/me/usage/${encodeURIComponent(id)}${month ? `?${new URLSearchParams({ month })}` : ""}`), getWords()]);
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
  if (!res.ok) throw new Error(`GET /me/usage/:id failed with ${res.status}`);
  const usage = (await res.json()) as UsageDetail;
  const { row, authorization: a } = usage;
  return (
    <ViewPanel
      key={id}
      path={path}
      back={usageListHref(month)}
      title={<Link href={`/individuals/${row.client.id}`} className="link link-hover">{clientName(row.client)}</Link>}
      badge={<UsageBadge result={row.result} gap={row.gap} words={w} f={f} />}
      sub={`${row.service.name} (${row.service.code}), ${f.date(a.startDate)} – ${f.date(a.endDate)}`}
    >
      <SidePanelBody>
        <UsageFacts usage={usage} words={w} f={f} />
      </SidePanelBody>
      <SidePanelFoot>
        <Link href={addVisitHref({ client: row.client.id })} scroll={false} className="btn btn-primary">{w.book}</Link>
      </SidePanelFoot>
    </ViewPanel>
  );
}
