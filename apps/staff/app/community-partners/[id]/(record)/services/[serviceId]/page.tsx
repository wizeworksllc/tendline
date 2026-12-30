import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "@tendline/ui/icons";
import { SidePanelBody, SidePanelFoot, SidePanelRows, SidePanelSection } from "@tendline/ui/side-panel";
import { StateLabel } from "@/components/state-label";
import { ViewPanel } from "@/components/view-panel";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { Rates } from "@/app/regional-centers/service-dialogs";
import { getPartner, getPartnerServices } from "../../../../data";
import { partnerForm, partnerPage, partnerTab } from "../../../../partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.service };
}

/** D-179: one service a partner pays for, to read: its codes, its kind and every rate. Edit opens its form. */
export default async function PartnerServicePage({ params }: { params: Promise<{ id: string; serviceId: string }> }) {
  const [{ id, serviceId }, can, { t, terms }] = await Promise.all([params, rights(), getWords()]);
  const [one, list] = await Promise.all([getPartner(id), getPartnerServices(id)]);
  const s = list?.services.find((x) => x.id === serviceId);
  if (!one || !s) notFound();
  const w = t.office.centers;
  return (
    <ViewPanel
      path={partnerForm.service(id, s.id)}
      back={partnerTab(id, "services")}
      title={s.name}
      badge={!s.active ? <StateLabel text={w.ended} tone="muted" /> : !s.currentRate && <StateLabel text={w.badge.rate} tone="warning" />}
      sub={<Link href={partnerPage(id)} className="link link-primary font-semibold">{one.facility.name}</Link>}
    >
      <SidePanelBody>
        <SidePanelSection first title={t.office.records.center.codes}>
          <SidePanelRows
            rows={[
              { label: w.form.kind, value: s.kind ? terms.serviceLong[s.kind] : <StateLabel text={w.badge.kind} tone="warning" /> },
              ...(s.vendorNumber ? [{ label: w.vendorNumber, value: s.vendorNumber }] : []),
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
          <Link href={partnerForm.editService(id, s.id)} scroll={false} className="btn btn-primary">
            <Pencil aria-hidden />
            {t.common.edit}
          </Link>
        </SidePanelFoot>
      )}
    </ViewPanel>
  );
}
