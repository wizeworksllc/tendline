import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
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
    <PageModal back="/regional-centers" title={w.form.add} sub={w.form.addText}>
      <AddCenterForm />
    </PageModal>
  );
}
