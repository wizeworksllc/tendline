import type { Metadata } from "next";
import { LegalDocument, legalFacts } from "@/components/legal-document";
import { words } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.accessibilityTitle };
}

/** WEB-05, WEB-07: what the site does for accessibility, and how to report a problem. */
export default async function AccessibilityPage() {
  const [{ t }, facts] = await Promise.all([words(), legalFacts()]);
  return <LegalDocument title={t.accessibilityTitle} page={t.accessibilityPage(facts)} t={t} />;
}
