import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerPage, shortOf } from "../../../centers";
import { getCenterPage } from "../../../data";
import { NewServiceForm } from "../../../service-dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.form.addService };
}

/** PLAT-07 (D-131): one more service a center pays for, a form page of its own. Only those who change settings, at a center in use. */
export default async function NewServicePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.settings) notFound();
  const c = await getCenterPage(id);
  if (!c || !c.active) notFound();
  const w = t.office.centers.form;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.office.centers.title, href: "/regional-centers" }, { label: c.name, href: centerPage(c.id) }, { label: w.addService }]} />
      <PageHeader title={w.addService} description={w.addServiceText(shortOf(c))} />
      <NewServiceForm centerId={c.id} back={centerPage(c.id)} />
    </div>
  );
}
