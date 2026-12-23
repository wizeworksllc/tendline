import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BLOCK_FIELDS, WEBSITE_BLOCKS, type WebsiteBlockKind } from "@tendline/contracts";
import { PageHeader } from "@tendline/ui/page-header";
import { PageCrumbs } from "@/components/record-parts";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { SectionForm } from "../../blocks";
import { getWebsite } from "../../data";

/** The address holds a section's kind only: one of the website's own list, else not found. */
const asKind = (kind: string): WebsiteBlockKind | null => ((WEBSITE_BLOCKS as readonly string[]).includes(kind) ? (kind as WebsiteBlockKind) : null);

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }): Promise<Metadata> {
  const [{ kind }, { t, terms }] = await Promise.all([params, getWords()]);
  const k = asKind(kind);
  return { title: k ? t.settings.website.block.editTitle(terms.websiteBlock[k]) : t.shared.settingsNav.pages.website.label };
}

/** WEB-10 (D-131, form pages): one home page section's own words. Those who may change the website; the API refuses anyone else. */
export default async function WebsiteSectionPage({ params }: { params: Promise<{ kind: string }> }) {
  const kind = asKind((await params).kind);
  if (!kind || !Object.values(BLOCK_FIELDS[kind]).some(Boolean)) notFound();
  const [website, branding, { t, terms }] = await Promise.all([getWebsite(), getBranding(), getWords()]);
  const block = website.blocks.find((b) => b.kind === kind);
  if (!block) notFound();
  const w = t.settings.website;
  const title = w.block.editTitle(terms.websiteBlock[kind]);
  return (
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.shared.settingsNav.title, href: "/settings" }, { label: t.shared.settingsNav.pages.website.label, href: "/settings/website" }, { label: title }]} />
      <PageHeader title={title} description={w.block.editText} />
      <SectionForm block={block} agencyName={branding?.displayName ?? w.agency} />
    </div>
  );
}
