import type { Metadata } from "next";
import { LegalDocument, legalFacts } from "@/components/legal-document";
import { words } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.nondiscriminationTitle };
}

/** WEB-07: the agency's nondiscrimination notice and free language help, with its own phone, email and address. */
export default async function NondiscriminationPage() {
  const [{ t }, facts] = await Promise.all([words(), legalFacts()]);
  return <LegalDocument title={t.nondiscriminationTitle} page={t.nondiscriminationPage(facts)} t={t} />;
}
