import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageModal } from "@/components/page-modal";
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
    <PageModal back="/settings/branding" title={w.editWords} sub={w.wordsHint}>
      <WordsForm terminology={branding.terminology} />
    </PageModal>
  );
}
