import type { Metadata } from "next";
import { LegalDocument, legalFacts } from "@/components/legal-document";
import { words } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words();
  return { title: t.privacyTitle };
}

/** WEB-02: the website's privacy policy, with this agency's name, phone and address. */
export default async function PrivacyPage() {
  const [{ t }, facts] = await Promise.all([words(), legalFacts()]);
  return <LegalDocument title={t.privacyTitle} page={t.privacyPage(facts)} t={t} />;
}
