import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { authorizationServices } from "../../../../auth-services";
import { getClient } from "../../../../data";
import { AuthorizationForm } from "../../../forms";
import { FormFrame } from "../../form-frame";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.dialogs.addAuthorization };
}

/** AUTH-01, AUTH-02 (D-131): copy an authorization from the purchase of service. The center's own active services are offered, and every partner's (D-179). */
export default async function AddAuthorizationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [client, can, { t, terms }] = await Promise.all([getClient(id), rights(), getWords()]);
  if (!client || client.crisisOnly || client.status === "discharged" || !can.authorizations) notFound();
  const { options } = await authorizationServices(client);
  if (!options.length) notFound();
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
        services={options}
      />
    </FormFrame>
  );
}
