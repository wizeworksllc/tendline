import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerPage } from "../../../centers";
import { getCenterPage } from "../../../data";
import { ServiceForm } from "../../../service-dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.form.editService };
}

/**
 * PLAT-07 (D-114, D-131): one service's name, codes and rates, and the way to
 * end it, on a form page of its own. To do's "Add rate" and "Set form" open it.
 */
export default async function EditServicePage({ params }: { params: Promise<{ id: string; serviceId: string }> }) {
  const [{ id, serviceId }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.settings) notFound();
  const c = await getCenterPage(id);
  const s = c?.services.find((x) => x.id === serviceId);
  if (!c || !s) notFound();
  const gap = c.gaps.find((g) => g.needs === "rate" && g.service.id === s.id);
  const w = t.office.centers.form;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.office.centers.title, href: "/regional-centers" }, { label: c.name, href: centerPage(c.id) }, { label: s.name }]} />
      <PageHeader title={w.editService} description={t.office.records.center.serviceLede(s.name, c.name)} />
      <ServiceForm service={s} gap={gap} back={centerPage(c.id)} />
    </div>
  );
}
