import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { AddCenterForm } from "../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.centers.form.add };
}

/** PLAT-07 (D-114, D-131, form pages): a new Regional Center and the first service it pays for. Only those who change settings. */
export default async function AddCenterPage() {
  const [can, { t }] = await Promise.all([rights(), getWords()]);
  if (!can.settings) notFound();
  const w = t.office.centers;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: w.title, href: "/regional-centers" }, { label: w.form.add }]} />
      <PageHeader title={w.form.add} description={w.form.addText} />
      <AddCenterForm />
    </div>
  );
}
