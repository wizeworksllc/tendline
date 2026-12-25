import type { Metadata } from "next";
import { PageModal } from "@/components/page-modal";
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
    <PageModal back="/settings/website" title={w.editFooter} sub={w.footerLede}>
      <WebsiteFooterForm website={website} />
    </PageModal>
  );
}
