import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { PageModal } from "@/components/page-modal";
import { getAiAvailable } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { readerNow } from "@/lib/zone";
import { AddReferralForm } from "../add-dialog";
import { listCoordinators } from "../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.referrals.add };
}

/** REF-03 (D-117, D-131, form pages): a referral that came by email or phone, with its PDF. Only intake. */
export default async function AddReferralPage() {
  const [can, { t }] = await Promise.all([rights(), getWords()]);
  if (!can.intake) notFound();
  const [centers, coordinators, ai, now] = await Promise.all([listRegionalCenters(), listCoordinators(), getAiAvailable(), readerNow()]);
  const w = t.clients.referrals;
  return (
    <PageModal back="/referrals" title={w.add} sub={w.addText}>
      <AddReferralForm centers={centers.filter((c) => c.active).map((c) => ({ id: c.id, name: c.name }))} coordinators={coordinators} now={now} ai={ai} />
    </PageModal>
  );
}
