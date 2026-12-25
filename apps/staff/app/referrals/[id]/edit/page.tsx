import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getReferral } from "../../data";
import { EditDetailsForm } from "../../detail-dialogs";
import { isOpen } from "../../referrals";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.referrals.edit.title };
}

/** D-117 (D-131, form pages): fix a referral's details while it is open. Intake only. */
export default async function EditReferralPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can, { t }] = await Promise.all([params, rights(), getWords()]);
  const r = await getReferral(id);
  if (!r || !can.intake || !isOpen(r)) notFound();
  // A center no longer in use stays a choice for the referral that has it.
  const centers = (await listRegionalCenters()).filter((c) => c.active || c.id === r.regionalCenter.id).map((c) => ({ id: c.id, name: c.name }));
  const w = t.clients.referrals;
  return (
    <PageModal back={`/referrals/${r.id}`} title={w.edit.title} sub={w.edit.text}>
      <EditDetailsForm referral={r} centers={centers} />
    </PageModal>
  );
}
