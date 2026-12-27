import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerTab } from "../../../../../centers";
import { getCenterPage } from "../../../../../data";
import { ServiceForm } from "../../../../../service-dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.form.editService };
}

/**
 * PLAT-07 (D-114, D-152): one service's name, codes and rates, and the way to
 * end it, in a modal. To do's "Add rate" and "Set kind" open it.
 * Opened from Services (`?from=services`), it goes back there (D-147).
 */
export default async function EditServicePage({ params, searchParams }: { params: Promise<{ id: string; serviceId: string }>; searchParams: Promise<{ from?: string }> }) {
  const [{ id, serviceId }, { from }, can, { t }] = await Promise.all([params, searchParams, rights(), getWords()]);
  if (!can.settings) notFound();
  const c = await getCenterPage(id);
  const s = c?.services.find((x) => x.id === serviceId);
  if (!c || !s) notFound();
  const gap = c.gaps.find((g) => g.needs === "rate" && g.service.id === s.id);
  const w = t.office.centers.form;
  const fromServices = from === "services";
  return (
    <PageModal back={fromServices ? "/services" : centerTab(c.id, "services")} title={w.editService} sub={t.office.records.center.serviceLede(s.name, c.name)}>
      <ServiceForm service={s} gap={gap} back={fromServices ? "/services" : centerTab(c.id, "services")} />
    </PageModal>
  );
}
