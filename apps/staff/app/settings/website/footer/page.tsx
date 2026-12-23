import type { Metadata } from "next";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { getWebsite } from "../data";
import { WebsiteFooterForm } from "../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.website.editFooter };
}

/** WEB-07 (D-131, form pages): the footer's own details. Those who may change the website; the API refuses anyone else. */
export default async function WebsiteFooterPage() {
  const [website, { t }] = await Promise.all([getWebsite(), getWords()]);
  const w = t.settings.website;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.shared.settingsNav.title, href: "/settings" }, { label: t.shared.settingsNav.pages.website.label, href: "/settings/website" }, { label: w.editFooter }]} />
      <PageHeader title={w.editFooter} description={w.footerLede} />
      <WebsiteFooterForm website={website} />
    </div>
  );
}
