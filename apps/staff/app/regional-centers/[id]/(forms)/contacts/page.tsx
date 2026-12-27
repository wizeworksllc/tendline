import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerPage, shortOf } from "../../../centers";
import { getCenterPage } from "../../../data";
import { ContactsForm } from "../../../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.center.contactsTitle };
}

/** PLAT-07, D-102 (D-152): who to call at a center, in a modal. Only those who change settings. */
export default async function CenterContactsPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.settings) notFound();
  const c = await getCenterPage(id);
  if (!c) notFound();
  const w = t.office.records.center;
  return (
    <PageModal back={centerPage(c.id)} title={w.contactsTitle} sub={t.office.centers.form.contactsText(shortOf(c))}>
      <ContactsForm center={c} back={centerPage(c.id)} />
    </PageModal>
  );
}
