import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerTab, shortOf } from "../../../../centers";
import { getCenterPage } from "../../../../data";
import { NewServiceForm } from "../../../../service-dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.form.addService };
}

/** PLAT-07 (D-131): one more service a center pays for, in a modal (D-152). Only those who change settings, at a center in use. */
export default async function NewServicePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.settings) notFound();
  const c = await getCenterPage(id);
  if (!c || !c.active) notFound();
  const w = t.office.centers.form;
  return (
    <PageModal back={centerTab(c.id, "services")} title={w.addService} sub={w.addServiceText(shortOf(c))}>
      <NewServiceForm centerId={c.id} back={centerTab(c.id, "services")} />
    </PageModal>
  );
}
