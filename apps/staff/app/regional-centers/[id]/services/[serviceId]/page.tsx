import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@wizeworks/silicaui-react";
import { AlertTriangle, Pencil } from "@tendline/ui/icons";
import { SidePanelBody, SidePanelFoot, SidePanelRows, SidePanelSection } from "@tendline/ui/side-panel";
import { StateLabel } from "@/components/state-label";
import { ViewPanel } from "@/components/view-panel";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerForm, centerPage } from "../../../centers";
import { getCenterPage } from "../../../data";
import { Rates } from "../../../service-dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.service };
}

/** PLAT-07 (D-114, D-152): one service a center pays for, to read: its codes, its kind and every rate. Edit opens its form. */
export default async function ServicePage({ params }: { params: Promise<{ id: string; serviceId: string }> }) {
  const [{ id, serviceId }, can, { t, terms, f }] = await Promise.all([params, rights(), getWords()]);
  const c = await getCenterPage(id);
  const s = c?.services.find((x) => x.id === serviceId);
  if (!c || !s) notFound();
  const w = t.office.centers;
  const gap = c.gaps.find((g) => g.needs === "rate" && g.service.id === s.id);
  return (
    <ViewPanel
      path={centerForm.service(c.id, s.id)}
      back={centerPage(c.id)}
      title={s.name}
      badge={!s.active ? <StateLabel text={w.ended} tone="muted" /> : !s.currentRate && <StateLabel text={w.badge.rate} tone="warning" />}
      sub={<Link href={centerPage(c.id)} className="link link-primary font-semibold">{c.name}</Link>}
    >
      <SidePanelBody>
        {gap && (
          <Alert color="warning" variant="soft">
            <AlertTriangle aria-hidden />
            <span>{gap.rated ? w.form.noRateThen(gap.visits, f.dateShort(gap.since!)) : w.form.noRateYet(gap.visits, gap.since && f.dateShort(gap.since))}</span>
          </Alert>
        )}
        <SidePanelSection first title={t.office.records.center.codes}>
          <SidePanelRows
            rows={[
              { label: w.form.kind, value: s.kind ? terms.serviceLong[s.kind] : <StateLabel text={w.badge.kind} tone="warning" /> },
              { label: w.vendorNumber, value: s.vendorNumber },
              { label: w.form.serviceCode, value: s.serviceCode },
              ...(s.subCode ? [{ label: w.form.subCode, value: s.subCode }] : []),
              { label: w.form.unit, value: terms.unit[s.unit] },
            ]}
          />
        </SidePanelSection>
        <SidePanelSection title={w.rates}>
          {s.rates.length ? <Rates service={s} canEdit={false} /> : <p className="text-secondary">{w.badge.rate}</p>}
        </SidePanelSection>
      </SidePanelBody>
      {can.settings && (
        <SidePanelFoot>
          <Link href={centerForm.editService(c.id, s.id)} scroll={false} className="btn btn-primary">
            <Pencil aria-hidden />
            {t.common.edit}
          </Link>
        </SidePanelFoot>
      )}
    </ViewPanel>
  );
}
