import type { Metadata } from "next";
import { LegalDocument, legalFacts } from "@/components/legal-document";
import { words } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.termsTitle };
}

/** WEB-02: the website's terms of use, with this agency's name, phone and address. */
export default async function TermsPage() {
  const [{ t }, facts] = await Promise.all([words(), legalFacts()]);
  return <LegalDocument title={t.termsTitle} page={t.termsPage(facts)} t={t} />;
}
