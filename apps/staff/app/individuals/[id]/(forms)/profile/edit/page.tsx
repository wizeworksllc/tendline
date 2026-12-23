import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFacilities } from "@/app/community-partners/data";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getClient } from "../../../../data";
import { ProfileForm } from "../../../forms";
import { FormFrame } from "../../form-frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.dialogs.editProfile };
}

/** CLIENT-01, CLIENT-09 (D-131): the profile has eleven fields, so it is changed on its own page. */
export default async function EditProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const can = await rights();
  if (!can.clientEdit) notFound();
  const [client, centers, partners, { t }] = await Promise.all([getClient(id), listRegionalCenters(), getFacilities(), getWords()]);
  if (!client || client.crisisOnly) notFound();
  const w = t.clients.dialogs;
  return (
    <FormFrame client={client} title={w.editProfile} lede={w.editProfileLede}>
      <ProfileForm
        client={client}
        centers={centers.filter((c) => c.active || c.id === client.regionalCenter.id).map((c) => ({ id: c.id, label: c.shortName ?? c.name }))}
        facilities={partners.items.filter((p) => p.active || p.id === client.facility?.id).map((p) => ({ id: p.id, name: p.name }))}
      />
    </FormFrame>
  );
}
