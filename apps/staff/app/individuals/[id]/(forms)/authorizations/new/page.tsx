import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRegionalCenter } from "@/app/regional-centers/data";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getClient } from "../../../../data";
import { AuthorizationForm } from "../../../forms";
import { FormFrame } from "../../form-frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.dialogs.addAuthorization };
}

/** AUTH-01, AUTH-02 (D-131): copy an authorization from the purchase of service. Only the center's own active services are offered. */
export default async function AddAuthorizationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [client, can, { t, terms }] = await Promise.all([getClient(id), rights(), getWords()]);
  if (!client || client.crisisOnly || client.status === "discharged" || !can.authorizations) notFound();
  const center = await getRegionalCenter(client.regionalCenter.id);
  const services = (center?.services ?? []).filter((s) => s.active);
  if (!services.length) notFound();
  const w = t.clients.dialogs;
  return (
    <FormFrame
      client={client}
      tab={{ label: terms.clientTab.authorizations, href: `/individuals/${client.id}/authorizations` }}
      title={w.addAuthorization}
      size="short"
      lede={w.addAuthorizationText(client.regionalCenter.shortName ?? t.clients.field.regionalCenter)}
    >
      <AuthorizationForm
        clientId={client.id}
        services={services.map((s) => ({
          id: s.id,
          label: w.serviceOption(s.name, `${s.serviceCode}${s.subCode ? `-${s.subCode}` : ""}`, terms.unit[s.unit]),
          unit: s.unit,
          unitsPeriod: center!.unitsPeriod,
        }))}
      />
    </FormFrame>
  );
}
