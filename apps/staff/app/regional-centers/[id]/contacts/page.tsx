import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { centerPage, shortOf } from "../../centers";
import { getCenterPage } from "../../data";
import { ContactsForm } from "../../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.office.records.center.contactsTitle };
}

/** PLAT-07, D-102 (D-131): who to call at a center, a form page of its own. Only those who change settings. */
export default async function CenterContactsPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  if (!can.settings) notFound();
  const c = await getCenterPage(id);
  if (!c) notFound();
  const w = t.office.records.center;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.office.centers.title, href: "/regional-centers" }, { label: c.name, href: centerPage(c.id) }, { label: w.contactsTitle }]} />
      <PageHeader title={w.contactsTitle} description={t.office.centers.form.contactsText(shortOf(c))} />
      <ContactsForm center={c} back={centerPage(c.id)} />
    </div>
  );
}
