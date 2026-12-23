import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { WordsForm } from "../dialogs";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.branding.editWords };
}

/** TEN-04 (D-131, form pages): the agency's own words for its pages. Those who may change branding; the API refuses anyone else. */
export default async function BrandingWordsPage() {
  const [branding, { t }] = await Promise.all([getBranding(), getWords()]);
  if (!branding) notFound();
  const w = t.settings.branding;
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.shared.settingsNav.title, href: "/settings" }, { label: t.shared.settingsNav.pages.branding.label, href: "/settings/branding" }, { label: w.editWords }]} />
      <PageHeader title={w.editWords} description={w.wordsHint} />
      <WordsForm terminology={branding.terminology} />
    </div>
  );
}
